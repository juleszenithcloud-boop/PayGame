import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { GET as queueGET } from "@/app/api/delivery/queue/route";
import { POST as ackPOST } from "@/app/api/delivery/ack/route";
import { ApiError } from "@/lib/http";
import { generateApiKey } from "@/lib/server-auth";
import {
  ackJob,
  addInterval,
  claimJobs,
  markOrderPaid,
  markOrderRefunded,
  renderCommand,
  type Tx,
} from "./delivery";
import { expireSubscription } from "./subscriptions";

// Le moteur parle à Prisma : on le remplace par une base en mémoire (voir src/test/fake-db.ts).
vi.mock("@/lib/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

const tx = fakeDb as unknown as Tx;
const STEAM = "76561198000000000";
const ago = (s: number) => new Date(Date.now() - s * 1000);
const ahead = (s: number) => new Date(Date.now() + s * 1000);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

interface Scenario {
  server: Row;
  server2: Row;
  player: Row;
  pkg: Row;
  order: Row;
  item: Row;
  apiKey: string;
}

/** Boutique, 2 serveurs, un joueur, un pack VIP (1 commande d'achat) et une commande PENDING. */
function scenario(over: { pkg?: Row; quantity?: number; player?: Row; order?: Row; targetBoth?: boolean } = {}): Scenario {
  const { key, hash, hint } = generateApiKey();
  const server = fakeDb.seed("gameServer", { storeId: "store1", name: "S1", game: "GMOD", apiKeyHash: hash, apiKeyHint: hint, online: false, revokedAt: null, lastSeenAt: null });
  const server2 = fakeDb.seed("gameServer", { storeId: "store1", name: "S2", game: "GMOD", apiKeyHash: "other", apiKeyHint: "x", online: false, revokedAt: null, lastSeenAt: null });
  const player = fakeDb.seed("player", { storeId: "store1", username: "Tester", steamId64: STEAM, license: null, uuid: null, walletBalance: 0, ...over.player });
  const pkg = fakeDb.seed("package", { storeId: "store1", name: "VIP", type: "ONE_TIME", priceCents: 1999, ...over.pkg });
  fakeDb.seed("packageCommand", { packageId: pkg.id, trigger: "PURCHASE", command: "ulx adduserid {steamid64} vip", requireOnline: false, position: 0 });
  fakeDb.seed("packageServer", { packageId: pkg.id, serverId: server.id });
  if (over.targetBoth) fakeDb.seed("packageServer", { packageId: pkg.id, serverId: server2.id });
  const order = fakeDb.seed("order", { storeId: "store1", playerId: player.id, status: "PENDING", couponId: null, gatewayPaymentRef: null, ...over.order });
  const item = fakeDb.seed("orderItem", { orderId: order.id, packageId: pkg.id, name: "VIP", unitPriceCents: 1999, quantity: over.quantity ?? 1 });
  return { server, server2, player, pkg, order, item, apiKey: key };
}

const pay = (s: Scenario) => markOrderPaid(tx, { orderId: s.order.id, paymentRef: "pi_1", subscriptionRef: null });
const jobs = (where: Row = {}) => fakeDb.tables.deliveryJob.filter((j) => Object.entries(where).every(([k, v]) => j[k] === v));
const job = (id: string) => fakeDb.tables.deliveryJob.find((j) => j.id === id)!;
const orderStatus = (id: string) => fakeDb.tables.order.find((o) => o.id === id)!.status;

/** Job déjà payé, prêt à être récupéré par `server`. */
function queuedJob(s: Scenario, over: Row = {}): Row {
  fakeDb.tables.order.find((o) => o.id === s.order.id)!.status = "PAID";
  return fakeDb.seed("deliveryJob", {
    orderId: s.order.id, orderItemId: s.item.id, serverId: s.server.id, command: "say hi",
    dedupeKey: `k_${Math.random()}`, ...over,
  });
}

beforeEach(() => fakeDb.reset());

describe("assainissement des commandes (anti-injection)", () => {
  const player = (username: string) => ({ username, steamId64: STEAM, license: null, uuid: null });

  it("conserve les pseudos légitimes (accents, espaces, tirets)", () => {
    expect(renderCommand("say {username}", player("Zoé Müller-1_x.y"))).toBe("say Zoé Müller-1_x.y");
  });

  it("supprime séparateurs, sous-shell, guillemets et retours à la ligne", () => {
    const evil = 'a; b && c | d `x` $(y) "q" \'z\' <o> \\ \nrcon_password pwned\r';
    const out = renderCommand("say {username}", player(evil));
    expect(out.startsWith("say ")).toBe(true);
    expect(out.slice(4)).toMatch(/^[\p{L}\p{N} _.:\-]*$/u);
    for (const bad of [";", "&", "|", "`", "$", "(", ")", '"', "'", "<", ">", "\\", "\n", "\r"]) expect(out).not.toContain(bad);
  });

  it("ne permet pas de réinjecter un placeholder ni d'ouvrir une nouvelle commande", () => {
    const out = renderCommand("say {username}", player("{steamid64}\nquit"));
    expect(out).not.toContain("{");
    expect(out.split("\n")).toHaveLength(1);
  });

  it("tronque les valeurs à 64 caractères", () => {
    expect(renderCommand("{username}", player("a".repeat(200)))).toHaveLength(64);
  });

  it("remplace toutes les occurrences et les identifiants manquants par une chaîne vide", () => {
    expect(renderCommand("{steamid64}/{steamid64}/{license}/{uuid}", player("x"))).toBe(`${STEAM}/${STEAM}//`);
  });

  it("assainit aussi les identifiants (steamid64 forgé)", () => {
    const out = renderCommand("grant {steamid64}", { username: "x", steamId64: "1; rm -rf /", license: null, uuid: null });
    expect(out).toBe("grant 1 rm -rf ");
  });
});

describe("création idempotente des jobs (markOrderPaid)", () => {
  it("crée un job par commande × serveur × quantité, avec commande rendue et dedupeKey unique", async () => {
    const s = scenario({ quantity: 2, targetBoth: true });
    expect(await pay(s)).toBe(true);

    const created = jobs();
    expect(created).toHaveLength(4); // 1 commande × 2 serveurs × 2 unités
    expect(new Set(created.map((j) => j.dedupeKey)).size).toBe(4);
    expect(created.every((j) => j.status === "QUEUED" && j.attempts === 0 && j.trigger === "PURCHASE")).toBe(true);
    expect(created[0]!.command).toBe(`ulx adduserid ${STEAM} vip`);
    expect(orderStatus(s.order.id)).toBe("PAID");
    expect(fakeDb.tables.order[0]!.gatewayPaymentRef).toBe("pi_1");
  });

  it("ignore le rejeu d'un événement déjà traité (commande déjà PAID)", async () => {
    const s = scenario();
    expect(await pay(s)).toBe(true);
    expect(await pay(s)).toBe(false);
    expect(jobs()).toHaveLength(1);
  });

  it("ne crée aucun doublon même si le marqueur d'état est rejoué (dedupeKey)", async () => {
    const s = scenario({ quantity: 2 });
    await pay(s);
    fakeDb.tables.order[0]!.status = "PENDING"; // simule un rejeu après incident
    expect(await pay(s)).toBe(true);
    expect(jobs()).toHaveLength(2);
  });

  it("cible tous les serveurs de la boutique si le pack n'en désigne aucun", async () => {
    const s = scenario();
    fakeDb.tables.packageServer = [];
    await pay(s);
    expect(jobs().map((j) => j.serverId).sort()).toEqual([s.server.id, s.server2.id].sort());
  });

  it("assainit le pseudo du joueur dans les jobs créés", async () => {
    const s = scenario({ player: { username: "Eve; quit\nrcon_password x" } });
    fakeDb.tables.packageCommand[0]!.command = "say {username}";
    await pay(s);
    const cmd = jobs()[0]!.command as string;
    expect(cmd).not.toMatch(/[;\n]/);
    expect(cmd.startsWith("say Eve")).toBe(true);
  });

  it("crédite une recharge wallet une seule fois et marque la commande livrée sans job", async () => {
    const s = scenario({ pkg: { type: "WALLET_TOPUP", walletCreditCents: 1000 }, quantity: 2 });
    fakeDb.tables.packageCommand = [];
    await pay(s);
    await pay(s);
    expect(fakeDb.tables.player[0]!.walletBalance).toBe(2000);
    expect(jobs()).toHaveLength(0);
    expect(orderStatus(s.order.id)).toBe("DELIVERED");
  });

  it("crée l'abonnement et incrémente le coupon une seule fois", async () => {
    const coupon = fakeDb.seed("coupon", { storeId: "store1", code: "WELCOME10", usedCount: 0 });
    const s = scenario({ pkg: { type: "SUBSCRIPTION", billingInterval: "MONTH", billingIntervalCount: 1 }, order: { couponId: coupon.id } });
    await markOrderPaid(tx, { orderId: s.order.id, paymentRef: "pi_1", subscriptionRef: "sub_1" });
    await markOrderPaid(tx, { orderId: s.order.id, paymentRef: "pi_1", subscriptionRef: "sub_1" });

    expect(coupon.usedCount).toBe(1);
    expect(fakeDb.tables.subscription).toHaveLength(1);
    const sub = fakeDb.tables.subscription[0]!;
    expect(sub.gatewaySubscriptionId).toBe("sub_1");
    expect(sub.expiresAt).toEqual(addInterval(sub.currentPeriodStart, "MONTH", 1));
  });

  it("déclenche les commandes d'expiration une seule fois", async () => {
    const s = scenario({ pkg: { type: "SUBSCRIPTION", billingInterval: "MONTH", billingIntervalCount: 1 } });
    fakeDb.seed("packageCommand", { packageId: s.pkg.id, trigger: "EXPIRATION", command: "ulx removeuserid {steamid64}", requireOnline: false, position: 1 });
    await markOrderPaid(tx, { orderId: s.order.id, paymentRef: "pi_1", subscriptionRef: "sub_1" });

    await expireSubscription(tx, "sub_1");
    await expireSubscription(tx, "sub_1");

    const expiration = jobs({ trigger: "EXPIRATION" });
    expect(expiration).toHaveLength(1);
    expect(expiration[0]!.command).toBe(`ulx removeuserid ${STEAM}`);
    expect(fakeDb.tables.subscription[0]!.status).toBe("EXPIRED");
  });
});

describe("remboursement", () => {
  it("annule les jobs d'achat en attente, crée les jobs REFUND et passe la commande à REFUNDED (une seule fois)", async () => {
    const s = scenario();
    fakeDb.seed("packageCommand", { packageId: s.pkg.id, trigger: "REFUND", command: "ulx removeuserid {steamid64}", requireOnline: false, position: 1 });
    await pay(s);

    await markOrderRefunded(tx, "pi_1");
    await markOrderRefunded(tx, "pi_1");

    const purchase = jobs({ trigger: "PURCHASE" });
    expect(purchase.every((j) => j.status === "FAILED" && /rembours/i.test(j.executionLog))).toBe(true);
    expect(jobs({ trigger: "REFUND" })).toHaveLength(1);
    expect(orderStatus(s.order.id)).toBe("REFUNDED");
  });
});

describe("récupération et verrouillage (claimJobs / GET /api/delivery/queue)", () => {
  it("verrouille le job : IN_PROGRESS, tentative +1, et pas de seconde livraison au poll suivant", async () => {
    const s = scenario();
    const j = queuedJob(s);

    const first = await claimJobs(s.server as never, new Set(), 10);
    expect(first.map((c) => c.id)).toEqual([j.id]);
    expect(first[0]).toMatchObject({ command: "say hi", attempt: 1, trigger: "PURCHASE", player: { username: "Tester", steamId64: STEAM } });
    expect(job(j.id)).toMatchObject({ status: "IN_PROGRESS", attempts: 1 });
    expect(job(j.id).lockedAt).toBeInstanceOf(Date);

    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
  });

  it("deux polls concurrents ne reçoivent jamais le même job", async () => {
    const s = scenario();
    for (let i = 0; i < 3; i++) queuedJob(s);
    const [a, b] = await Promise.all([claimJobs(s.server as never, new Set(), 10), claimJobs(s.server as never, new Set(), 10)]);
    const ids = [...a, ...b].map((c) => c.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });

  it("ne renvoie que les jobs du serveur authentifié", async () => {
    const s = scenario();
    queuedJob(s, { serverId: s.server2.id });
    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
  });

  it("respecte la limite demandée", async () => {
    const s = scenario();
    for (let i = 0; i < 3; i++) queuedJob(s);
    expect(await claimJobs(s.server as never, new Set(), 2)).toHaveLength(2);
    expect(jobs({ status: "QUEUED" })).toHaveLength(1);
  });

  it("ignore les jobs pas encore disponibles (backoff) et ceux d'une commande non payée", async () => {
    const s = scenario();
    queuedJob(s, { availableAt: ahead(60) });
    const unpaid = scenario();
    fakeDb.seed("deliveryJob", { orderId: unpaid.order.id, orderItemId: unpaid.item.id, serverId: s.server.id, command: "x", dedupeKey: "unpaid" });
    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
  });

  it("requireOnline : seulement si le joueur est dans la liste des connectés", async () => {
    const s = scenario();
    const j = queuedJob(s, { requireOnline: true });

    expect(await claimJobs(s.server as never, new Set(["76561198999999999"]), 10)).toEqual([]);
    expect(job(j.id)).toMatchObject({ status: "QUEUED", attempts: 0 }); // non consommé

    const got = await claimJobs(s.server as never, new Set([STEAM]), 10);
    expect(got.map((c) => c.id)).toEqual([j.id]);
  });

  it("requireOnline : reconnaît aussi license et uuid", async () => {
    const s = scenario({ player: { steamId64: null, uuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5" } });
    queuedJob(s, { requireOnline: true });
    expect(await claimJobs(s.server as never, new Set(["069a79f4-44e9-4726-a5be-fca90e38aaf5"]), 10)).toHaveLength(1);
  });

  it("un job sans requireOnline est livré même si le joueur est hors ligne", async () => {
    const s = scenario();
    queuedJob(s);
    expect(await claimJobs(s.server as never, new Set(), 10)).toHaveLength(1);
  });

  it("remet à disposition un job IN_PROGRESS dont le verrou a expiré (sans ACK)", async () => {
    const s = scenario();
    const j = queuedJob(s, { status: "IN_PROGRESS", attempts: 1, lockedAt: ago(300) });
    const got = await claimJobs(s.server as never, new Set(), 10);
    expect(got.map((c) => c.id)).toEqual([j.id]);
    expect(got[0]!.attempt).toBe(2);
  });

  it("ne reprend pas un job dont le verrou est encore valide", async () => {
    const s = scenario();
    queuedJob(s, { status: "IN_PROGRESS", attempts: 1, lockedAt: ago(10) });
    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
  });

  it("passe en FAILED un job verrouillé trop longtemps après le nombre maximal de tentatives", async () => {
    const s = scenario();
    const j = queuedJob(s, { status: "IN_PROGRESS", attempts: 5, lockedAt: ago(300) });
    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
    expect(job(j.id).status).toBe("FAILED");
    expect(job(j.id).executionLog).toMatch(/tentatives/i);
  });
});

describe("accusé de réception (ackJob / POST /api/delivery/ack)", () => {
  async function claimed(s: Scenario, over: Row = {}) {
    const j = queuedJob(s, over);
    await claimJobs(s.server as never, new Set(), 10);
    return j;
  }

  it("succès : DELIVERED, horodatage, preuve d'exécution, commande DELIVERED", async () => {
    const s = scenario();
    const j = await claimed(s);
    expect(await ackJob(s.server as never, { jobId: j.id, success: true, log: "ulx adduserid OK" })).toEqual({ status: "DELIVERED" });
    expect(job(j.id)).toMatchObject({ status: "DELIVERED", executionLog: "ulx adduserid OK", lockedAt: null });
    expect(job(j.id).deliveredAt).toBeInstanceOf(Date);
    expect(orderStatus(s.order.id)).toBe("DELIVERED");
  });

  it("la commande reste PAID tant qu'un autre job est en attente", async () => {
    const s = scenario();
    const j = await claimed(s);
    queuedJob(s, { availableAt: ahead(3600) });
    await ackJob(s.server as never, { jobId: j.id, success: true, log: "ok" });
    expect(orderStatus(s.order.id)).toBe("PAID");
  });

  it("est idempotent : un second ACK ne modifie rien", async () => {
    const s = scenario();
    const j = await claimed(s);
    await ackJob(s.server as never, { jobId: j.id, success: true, log: "premier" });
    const again = await ackJob(s.server as never, { jobId: j.id, success: false, log: "second" });
    expect(again).toEqual({ status: "DELIVERED" });
    expect(job(j.id).executionLog).toBe("premier");
  });

  it("échec sous le seuil : remise en file avec backoff exponentiel", async () => {
    const s = scenario();
    const j = await claimed(s); // attempts = 1
    const res = await ackJob(s.server as never, { jobId: j.id, success: false, log: "joueur introuvable" });
    expect(res).toEqual({ status: "QUEUED" });

    const after = job(j.id);
    expect(after).toMatchObject({ status: "QUEUED", attempts: 1, lockedAt: null, executionLog: "joueur introuvable" });
    const delay = after.availableAt.getTime() - Date.now();
    expect(delay).toBeGreaterThan(15_000);
    expect(delay).toBeLessThanOrEqual(20_000); // 2^1 × 10 s

    // Pas redistribué pendant le backoff, puis à nouveau disponible.
    expect(await claimJobs(s.server as never, new Set(), 10)).toEqual([]);
    after.availableAt = ago(1);
    expect((await claimJobs(s.server as never, new Set(), 10))[0]!.attempt).toBe(2);
  });

  it("échec au seuil de tentatives : FAILED définitif", async () => {
    const s = scenario();
    const j = await claimed(s);
    job(j.id).attempts = 5;
    expect(await ackJob(s.server as never, { jobId: j.id, success: false, log: "abandon" })).toEqual({ status: "FAILED" });
    expect(job(j.id).status).toBe("FAILED");
  });

  it("commande PARTIALLY_DELIVERED quand un job est livré et un autre définitivement en échec", async () => {
    const s = scenario();
    const ok = await claimed(s);
    const bad = queuedJob(s, { status: "IN_PROGRESS", attempts: 5, lockedAt: new Date() });
    await ackJob(s.server as never, { jobId: bad.id, success: false, log: "échec" });
    await ackJob(s.server as never, { jobId: ok.id, success: true, log: "ok" });
    expect(orderStatus(s.order.id)).toBe("PARTIALLY_DELIVERED");
  });

  it("refuse l'ACK d'un job appartenant à un autre serveur", async () => {
    const s = scenario();
    const j = await claimed(s);
    await expect(ackJob(s.server2 as never, { jobId: j.id, success: true, log: "ok" })).rejects.toMatchObject({ status: 404 });
    await expect(ackJob(s.server as never, { jobId: "inconnu", success: true, log: "ok" })).rejects.toBeInstanceOf(ApiError);
    expect(job(j.id).status).toBe("IN_PROGRESS");
  });

  it("n'accepte pas l'ACK d'un job jamais récupéré (QUEUED)", async () => {
    const s = scenario();
    const j = queuedJob(s);
    expect(await ackJob(s.server as never, { jobId: j.id, success: true, log: "triche" })).toEqual({ status: "QUEUED" });
    expect(job(j.id).status).toBe("QUEUED");
  });
});

describe("routes HTTP de livraison", () => {
  const get = (key?: string, qs = "") =>
    queueGET(new Request(`http://localhost/api/delivery/queue${qs}`, { headers: key ? { authorization: `Bearer ${key}` } : {} }));
  const ack = (key: string | undefined, body: unknown) =>
    ackPOST(new Request("http://localhost/api/delivery/ack", {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    }));

  it("refuse sans clé, avec une clé inconnue ou révoquée (401)", async () => {
    const s = scenario();
    expect((await get()).status).toBe(401);
    expect((await get("pgk_" + "a".repeat(43))).status).toBe(401);
    expect((await ack(undefined, { jobId: "x", success: true, log: "x" })).status).toBe(401);

    s.server.revokedAt = new Date();
    expect((await get(s.apiKey)).status).toBe(401);
  });

  it("authentifie, marque le serveur en ligne et retourne les jobs verrouillés", async () => {
    const s = scenario();
    const j = queuedJob(s);
    const res = await get(s.apiKey, "?limit=5");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { jobs: { id: string; command: string }[] };
    expect(body.jobs.map((x) => x.id)).toEqual([j.id]);
    expect(s.server.online).toBe(true);
    expect(s.server.lastSeenAt).toBeInstanceOf(Date);
    expect((await (await get(s.apiKey)).json()) as unknown).toEqual({ jobs: [] });
  });

  it("applique le filtre requireOnline via ?online=", async () => {
    const s = scenario();
    queuedJob(s, { requireOnline: true });
    expect(((await (await get(s.apiKey, "?online=111,222")).json()) as { jobs: unknown[] }).jobs).toHaveLength(0);
    expect(((await (await get(s.apiKey, `?online=111,${STEAM}`)).json()) as { jobs: unknown[] }).jobs).toHaveLength(1);
  });

  it("valide les paramètres (limit hors bornes => 400)", async () => {
    const s = scenario();
    expect((await get(s.apiKey, "?limit=0")).status).toBe(400);
    expect((await get(s.apiKey, "?limit=500")).status).toBe(400);
  });

  it("ack : valide le corps, confirme la livraison, 404 si le job est inconnu", async () => {
    const s = scenario();
    const j = queuedJob(s);
    await get(s.apiKey);

    expect((await ack(s.apiKey, { jobId: j.id })).status).toBe(400); // log et success manquants
    expect((await ack(s.apiKey, { jobId: j.id, success: true, log: "" })).status).toBe(400);

    const ok = await ack(s.apiKey, { jobId: j.id, success: true, log: "executed" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ status: "DELIVERED" });
    expect((await ack(s.apiKey, { jobId: "inconnu", success: true, log: "x" })).status).toBe(404);
  });
});
