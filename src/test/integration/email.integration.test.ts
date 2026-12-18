import type { AddressInfo } from "node:net";
import { simpleParser, type ParsedMail } from "mailparser";
import { SMTPServer } from "smtp-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { encryptSecret } from "@/lib/email/crypto";
import { EMAIL_RETRY_DELAYS_S, processEmailQueue } from "@/lib/email/queue";
import { markOrderPaid } from "@/lib/engine/delivery";
import { createOrder, createWorld, describeDb, type World } from "../integration";

const PASSWORD = "mot-de-passe-smtp-test";

describeDb("e-mails transactionnels — PostgreSQL réel + serveur SMTP local", () => {
  let w: World;
  let smtp: SMTPServer;
  let port: number;
  const received: ParsedMail[] = [];

  beforeAll(async () => {
    smtp = new SMTPServer({
      allowInsecureAuth: true,
      disabledCommands: ["STARTTLS"],
      onAuth: (auth, _s, cb) => (auth.username === "boutique" && auth.password === PASSWORD ? cb(null, { user: "ok" }) : cb(new Error("Identifiants refusés"))),
      onData(stream, _s, cb) {
        simpleParser(stream).then((m) => (received.push(m), cb()), cb);
      },
    });
    await new Promise<void>((r) => smtp.listen(0, "127.0.0.1", r));
    port = (smtp.server.address() as AddressInfo).port;
    w = await createWorld();
    await configure({});
  });
  afterAll(async () => {
    await w?.cleanup();
    await new Promise((r) => smtp?.close(() => r(null)));
  });

  const configure = (over: Record<string, unknown>) =>
    db.store.update({
      where: { id: w.storeId },
      data: {
        emailEnabled: true, smtpHost: "127.0.0.1", smtpPort: port, smtpSecure: false, smtpUser: "boutique", smtpPasswordEnc: encryptSecret(PASSWORD),
        emailFromName: "Test Shop", emailFrom: "shop@paygame.test", emailFooter: "Merci !",
        emailEvents: ["order.paid", "order.delivered", "order.refunded", "subscription.expired"], ...over,
      },
    });

  async function paidOrder(email: string | null) {
    const order = await createOrder(w);
    await db.order.update({ where: { id: order.id }, data: { customerEmail: email } });
    await db.$transaction((tx) => markOrderPaid(tx, { orderId: order.id, paymentRef: `${w.tag}_${order.id}`, subscriptionRef: null }));
    return order;
  }
  const mails = (orderId: string) => db.emailMessage.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } });

  it("paiement : e-mail rédigé, envoyé avec l'authentification SMTP, puis marqué SENT", async () => {
    received.length = 0;
    const order = await paidOrder("client@exemple.fr");
    const [queued] = await mails(order.id);
    expect(queued).toMatchObject({ event: "order.paid", status: "PENDING", toEmail: "client@exemple.fr" });

    expect(await processEmailQueue(50)).toMatchObject({ sent: expect.any(Number) });
    const mail = received.find((m) => m.subject?.includes("Commande confirmée"));
    expect(mail?.to).toMatchObject({ text: "client@exemple.fr" });
    expect(mail?.from?.text).toContain("shop@paygame.test");
    expect(mail?.text).toContain("Merci !");
    expect(mail?.html).toContain(order.id);
    expect((await mails(order.id))[0]).toMatchObject({ status: "SENT", attempts: 1 });
  });

  it("le mot de passe SMTP n'est jamais stocké en clair", async () => {
    const store = await db.store.findUniqueOrThrow({ where: { id: w.storeId } });
    expect(store.smtpPasswordEnc).not.toContain(PASSWORD);
    expect(store.smtpPasswordEnc.split(".")).toHaveLength(3);
  });

  it("aucun doublon : un second passage n'envoie rien de plus", async () => {
    const order = await paidOrder("client2@exemple.fr");
    await processEmailQueue(50);
    const before = received.length;
    await processEmailQueue(50);
    expect(received.length).toBe(before);
    expect(await mails(order.id)).toHaveLength(1);
  });

  it("rien n'est mis en file sans adresse, boutique désactivée ou événement coupé", async () => {
    const noAddress = await paidOrder(null);
    expect(await mails(noAddress.id)).toHaveLength(0);

    await configure({ emailEnabled: false });
    const disabled = await paidOrder("client@exemple.fr");
    expect(await mails(disabled.id)).toHaveLength(0);

    await configure({ emailEvents: ["order.refunded"] });
    const muted = await paidOrder("client@exemple.fr");
    expect(await mails(muted.id)).toHaveLength(0);
    await configure({});
  });

  it("échec SMTP : nouvel essai programmé, puis FAILED après le dernier délai, puis relance possible", async () => {
    await configure({ smtpPasswordEnc: encryptSecret("mauvais-mot-de-passe") });
    const order = await paidOrder("echec@exemple.fr");
    let now = new Date();
    await processEmailQueue(50, now);
    let [m] = await mails(order.id);
    expect(m).toMatchObject({ status: "PENDING", attempts: 1 });
    expect(m!.lastError).toBeTruthy();
    expect(m!.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());

    for (let i = 1; i < EMAIL_RETRY_DELAYS_S.length + 1; i++) {
      now = new Date(now.getTime() + 13 * 3600 * 1000);
      await processEmailQueue(50, now);
    }
    [m] = await mails(order.id);
    expect(m).toMatchObject({ status: "FAILED", attempts: EMAIL_RETRY_DELAYS_S.length + 1 });

    await configure({});
    await db.emailMessage.update({ where: { id: m!.id }, data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date() } });
    await processEmailQueue(50);
    expect((await mails(order.id))[0]).toMatchObject({ status: "SENT" });
  });

  it("un mot de passe illisible (pepper changé) échoue proprement, sans planter le worker", async () => {
    await configure({ smtpPasswordEnc: "abc.def.ghi" });
    const order = await paidOrder("illisible@exemple.fr");
    await processEmailQueue(50);
    expect((await mails(order.id))[0]!.lastError).toContain("illisible");
    await configure({});
  });

  it("deux workers simultanés n'envoient le message qu'une fois", async () => {
    received.length = 0;
    const order = await paidOrder("course@exemple.fr");
    await Promise.all([processEmailQueue(50), processEmailQueue(50)]);
    expect(received.filter((m) => m.to && "text" in m.to && m.to.text === "course@exemple.fr")).toHaveLength(1);
    expect((await mails(order.id))[0]).toMatchObject({ status: "SENT" });
  });
});
