import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { buildCheckoutBody } from "@/components/shop/cart";
import { markOrderPaid, type Tx } from "./delivery";
import { processWebhookQueue } from "./webhooks-out";

vi.mock("@/lib/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

const tx = fakeDb as unknown as Tx;

function giftOrder() {
  fakeDb.seed("gameServer", { storeId: "s", name: "S1" });
  const person = (username: string, steamId64: string) => fakeDb.seed("player", { storeId: "s", username, steamId64, license: null, uuid: null });
  const buyer = person("Acheteur", "76561198000000001");
  const friend = person("Ami", "76561198000000002");
  const pkg = fakeDb.seed("package", { storeId: "s", type: "SUBSCRIPTION", billingInterval: "MONTH", billingIntervalCount: 1 });
  fakeDb.seed("packageCommand", { packageId: pkg.id, trigger: "PURCHASE", command: "grant {username} {steamid64}" });
  const order = fakeDb.seed("order", { storeId: "s", playerId: buyer.id, recipientId: friend.id, status: "PENDING", couponId: null, totalCents: 500, currency: "EUR", gateway: "STRIPE" });
  fakeDb.seed("orderItem", { orderId: order.id, packageId: pkg.id, name: "VIP", quantity: 1, unitPriceCents: 500 });
  fakeDb.seed("webhookEndpoint", { storeId: "s", active: true, events: ["order.paid"], url: "http://hook.test", secret: "secret" });
  return { buyer, friend, order };
}
const pay = (id: string) => markOrderPaid(tx, { orderId: id, paymentRef: "pi", subscriptionRef: "sub" });

beforeEach(() => fakeDb.reset());
afterEach(() => vi.unstubAllGlobals());

describe("cadeaux", () => {
  it("livre et abonne le bénéficiaire, pas l'acheteur", async () => {
    const s = giftOrder();
    await pay(s.order.id);
    expect(fakeDb.tables.deliveryJob.map((j) => j.command)).toEqual(["grant Ami 76561198000000002"]);
    expect(fakeDb.tables.subscription[0]!.playerId).toBe(s.friend.id);
    expect(s.order.playerId).toBe(s.buyer.id);
  });

  it("le corps de checkout porte le destinataire avec le même type d'identifiant", () => {
    const body = buildCheckoutBody({ storeId: "s", items: [], username: "A", idKind: "uuid", playerId: "u1", couponCode: "", creatorCode: "", gift: { username: " B ", playerId: " u2 " } });
    expect(body).toMatchObject({ recipient: { username: "B", uuid: "u2" } });
  });
});

describe("file de webhooks sortants", () => {
  it("met un seul envoi en file par événement et le marque livré", async () => {
    const s = giftOrder();
    await pay(s.order.id);
    await pay(s.order.id);
    expect(fakeDb.tables.webhookDelivery).toHaveLength(1);

    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await processWebhookQueue()).toEqual({ sent: 1, failed: 0 });
    expect(await processWebhookQueue()).toEqual({ sent: 0, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
