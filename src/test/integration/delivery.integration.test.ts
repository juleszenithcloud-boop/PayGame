import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as queueGET } from "@/app/api/delivery/queue/route";
import { POST as ackPOST } from "@/app/api/delivery/ack/route";
import { db } from "@/lib/db";
import { claimJobs, markOrderPaid } from "@/lib/engine/delivery";
import { createOrder, createWorld, describeDb, type World } from "../integration";

describeDb("moteur de livraison — PostgreSQL réel", () => {
  let w: World;
  beforeAll(async () => {
    w = await createWorld();
  });
  afterAll(async () => w?.cleanup());

  const getServer = () => db.gameServer.findUniqueOrThrow({ where: { id: w.server.id } });
  const payTx = (orderId: string) =>
    db.$transaction((tx) => markOrderPaid(tx, { orderId, paymentRef: `pi_${orderId}`, subscriptionRef: null }));
  const jobsOf = (orderId: string) => db.deliveryJob.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } });

  /** Commande payée avec N jobs prêts à être livrés au serveur 1. */
  async function paidOrder(quantity = 1) {
    const order = await createOrder(w, { quantity });
    await payTx(order.id);
    return order;
  }

  const get = (key: string | undefined, qs = "") =>
    queueGET(new Request(`http://localhost/api/delivery/queue${qs}`, { headers: key ? { authorization: `Bearer ${key}` } : {} }));
  const ack = (key: string, body: unknown) =>
    ackPOST(new Request("http://localhost/api/delivery/ack", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(body) }));
  type Queue = { jobs: { id: string; orderId: string; command: string; attempt: number }[] };
  const poll = async (key = w.server.apiKey, qs = "") => ((await (await get(key, qs)).json()) as Queue).jobs;

  describe("création sans doublon", () => {
    it("crée les jobs une seule fois, même si le paiement est rejoué", async () => {
      const order = await createOrder(w, { quantity: 3 });
      expect(await payTx(order.id)).toBe(true);
      expect(await payTx(order.id)).toBe(false); // déjà PAID

      await db.order.update({ where: { id: order.id }, data: { status: "PENDING" } }); // rejeu après incident
      expect(await payTx(order.id)).toBe(true);
      expect(await jobsOf(order.id)).toHaveLength(3);
    });

    it("la contrainte unique dedupeKey est appliquée par PostgreSQL", async () => {
      const order = await paidOrder();
      const [existing] = await jobsOf(order.id);
      await expect(
        db.deliveryJob.create({
          data: { orderId: order.id, orderItemId: existing!.orderItemId, serverId: w.server.id, command: "x", dedupeKey: existing!.dedupeKey },
        }),
      ).rejects.toMatchObject({ code: "P2002" });
    });

    it("deux paiements concurrents de la même commande ne dupliquent rien", async () => {
      const order = await createOrder(w, { quantity: 2 });
      const results = await Promise.allSettled([payTx(order.id), payTx(order.id), payTx(order.id)]);
      expect(results.filter((r) => r.status === "fulfilled" && r.value === true)).toHaveLength(1);
      expect(await jobsOf(order.id)).toHaveLength(2);
    });
  });

  describe("verrouillage atomique (GET /api/delivery/queue)", () => {
    it("des polls concurrents se partagent les jobs sans jamais en recevoir un en double", async () => {
      const order = await paidOrder(12);
      const server = await getServer();
      const batches = await Promise.all(Array.from({ length: 4 }, () => claimJobs(server, new Set(), 50)));
      const all = batches.flat();

      // Aucun job (de cette commande ou des tests précédents) n'est servi deux fois.
      expect(new Set(all.map((j) => j.id)).size).toBe(all.length);
      const jobs = await jobsOf(order.id);
      expect(all.filter((j) => j.orderId === order.id)).toHaveLength(12);
      expect(jobs.every((j) => j.status === "IN_PROGRESS" && j.attempts === 1 && j.lockedAt)).toBe(true);
    });

    it("authentifie la clé, marque le serveur en ligne, et ne re-livre pas un job verrouillé", async () => {
      const order = await paidOrder();
      const first = (await poll()).filter((j) => j.orderId === order.id);
      expect(first).toHaveLength(1);
      expect(first[0]).toMatchObject({ command: `ulx adduserid ${w.player.steamId64} vip`, attempt: 1 });
      const server = await getServer();
      expect(server.online).toBe(true);
      expect(server.lastSeenAt).toBeInstanceOf(Date);

      expect((await poll()).filter((j) => j.orderId === order.id)).toHaveLength(0);
    });

    it("ne sert que les jobs du serveur authentifié", async () => {
      const order = await paidOrder();
      expect((await poll(w.server2.apiKey)).filter((j) => j.orderId === order.id)).toHaveLength(0);
      expect((await poll(w.server.apiKey)).filter((j) => j.orderId === order.id)).toHaveLength(1);
    });

    it("requireOnline : attend que le joueur soit dans la liste des connectés", async () => {
      await db.packageCommand.update({ where: { id: w.pkg.commandId }, data: { requireOnline: true } });
      try {
        const order = await paidOrder();
        expect((await poll(w.server.apiKey, "?online=76561198000000001")).filter((j) => j.orderId === order.id)).toHaveLength(0);
        expect((await jobsOf(order.id))[0]).toMatchObject({ status: "QUEUED", attempts: 0 });

        const got = (await poll(w.server.apiKey, `?online=76561198000000001,${w.player.steamId64}`)).filter((j) => j.orderId === order.id);
        expect(got).toHaveLength(1);
      } finally {
        await db.packageCommand.update({ where: { id: w.pkg.commandId }, data: { requireOnline: false } });
      }
    });

    it("reprend un job dont le verrou a expiré (aucun ACK)", async () => {
      const order = await paidOrder();
      expect((await poll()).some((j) => j.orderId === order.id)).toBe(true);
      await db.deliveryJob.updateMany({ where: { orderId: order.id }, data: { lockedAt: new Date(Date.now() - 600_000) } });
      const again = (await poll()).filter((j) => j.orderId === order.id);
      expect(again).toHaveLength(1);
      expect(again[0]!.attempt).toBe(2);
    });

    it("refuse l'accès sans clé valide, ou avec une clé révoquée", async () => {
      expect((await get(undefined)).status).toBe(401);
      expect((await get("pgk_" + "z".repeat(43))).status).toBe(401);
      await db.gameServer.update({ where: { id: w.server2.id }, data: { revokedAt: new Date() } });
      try {
        expect((await get(w.server2.apiKey)).status).toBe(401);
      } finally {
        await db.gameServer.update({ where: { id: w.server2.id }, data: { revokedAt: null } });
      }
    });
  });

  describe("accusé de réception (POST /api/delivery/ack) et statut de commande", () => {
    it("succès : job DELIVERED avec preuve, puis commande DELIVERED ; ACK rejoué sans effet", async () => {
      const order = await paidOrder();
      const [j] = (await poll()).filter((x) => x.orderId === order.id);

      const res = await ack(w.server.apiKey, { jobId: j!.id, success: true, log: "ulx adduserid OK" });
      expect(await res.json()).toEqual({ status: "DELIVERED" });

      const job = await db.deliveryJob.findUniqueOrThrow({ where: { id: j!.id } });
      expect(job).toMatchObject({ status: "DELIVERED", executionLog: "ulx adduserid OK", lockedAt: null });
      expect(job.deliveredAt).toBeInstanceOf(Date);
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("DELIVERED");

      const replay = await ack(w.server.apiKey, { jobId: j!.id, success: false, log: "tardif" });
      expect(await replay.json()).toEqual({ status: "DELIVERED" });
      expect((await db.deliveryJob.findUniqueOrThrow({ where: { id: j!.id } })).executionLog).toBe("ulx adduserid OK");
    });

    it("la commande reste PAID tant que tous les jobs ne sont pas livrés", async () => {
      const order = await paidOrder(2);
      const mine = (await poll()).filter((x) => x.orderId === order.id);
      expect(mine).toHaveLength(2);
      await ack(w.server.apiKey, { jobId: mine[0]!.id, success: true, log: "ok" });
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
      await ack(w.server.apiKey, { jobId: mine[1]!.id, success: true, log: "ok" });
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("DELIVERED");
    });

    it("échec : remise en file avec délai ; au seuil de tentatives, FAILED → commande PARTIALLY_DELIVERED", async () => {
      const order = await paidOrder(2);
      const [a, b] = (await poll()).filter((x) => x.orderId === order.id);

      // Job A : échec sous le seuil => QUEUED avec backoff, non redistribué immédiatement.
      expect(await (await ack(w.server.apiKey, { jobId: a!.id, success: false, log: "joueur introuvable" })).json()).toEqual({ status: "QUEUED" });
      const queued = await db.deliveryJob.findUniqueOrThrow({ where: { id: a!.id } });
      expect(queued.availableAt.getTime()).toBeGreaterThan(Date.now() + 10_000);
      expect((await poll()).some((j) => j.id === a!.id)).toBe(false);

      // Job A à bout de tentatives => FAILED ; job B livré => commande partiellement livrée.
      await db.deliveryJob.update({ where: { id: a!.id }, data: { status: "IN_PROGRESS", attempts: 5, lockedAt: new Date() } });
      expect(await (await ack(w.server.apiKey, { jobId: a!.id, success: false, log: "abandon" })).json()).toEqual({ status: "FAILED" });
      await ack(w.server.apiKey, { jobId: b!.id, success: true, log: "ok" });
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PARTIALLY_DELIVERED");
    });

    it("un job FAILED relancé (retour en file) peut ensuite être livré", async () => {
      const order = await paidOrder();
      const [j] = (await poll()).filter((x) => x.orderId === order.id);
      await db.deliveryJob.update({ where: { id: j!.id }, data: { attempts: 5 } });
      await ack(w.server.apiKey, { jobId: j!.id, success: false, log: "abandon" });
      expect((await db.deliveryJob.findUniqueOrThrow({ where: { id: j!.id } })).status).toBe("FAILED");

      // Même opération que le bouton « Relancer » de l'admin.
      await db.deliveryJob.update({ where: { id: j!.id }, data: { status: "QUEUED", attempts: 0, availableAt: new Date(), lockedAt: null } });
      const again = (await poll()).filter((x) => x.id === j!.id);
      expect(again).toHaveLength(1);
      await ack(w.server.apiKey, { jobId: j!.id, success: true, log: "ok" });
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("DELIVERED");
    });

    it("refuse l'ACK d'un autre serveur (404), un corps invalide (400) ou sans clé (401)", async () => {
      const order = await paidOrder();
      const [j] = (await poll()).filter((x) => x.orderId === order.id);
      expect((await ack(w.server2.apiKey, { jobId: j!.id, success: true, log: "x" })).status).toBe(404);
      expect((await ack(w.server.apiKey, { jobId: j!.id, success: true })).status).toBe(400);
      expect((await ack("pgk_" + "z".repeat(43), { jobId: j!.id, success: true, log: "x" })).status).toBe(401);
      expect((await db.deliveryJob.findUniqueOrThrow({ where: { id: j!.id } })).status).toBe("IN_PROGRESS");
    });
  });
});
