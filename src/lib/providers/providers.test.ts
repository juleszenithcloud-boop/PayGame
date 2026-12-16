import { afterEach, describe, expect, it, vi } from "vitest";
import { cryptoProvider, signCryptoPayload } from "./crypto";
import { availableGateways } from "./index";
import { paypalProvider } from "./paypal";
import { stripeProvider } from "./stripe";
import { WebhookSignatureError } from "./types";

const signed = (body: unknown, t?: number) => {
  const raw = JSON.stringify(body);
  return { raw, headers: new Headers({ "x-paygame-signature": signCryptoPayload(raw, t) }) };
};
const payment = { id: "evt1", status: "confirmed", orderId: "o1", txHash: "ABCDEF123456", asset: "LTC", amountCents: 1999, currency: "eur" };

describe("sélection des passerelles", () => {
  it("ne propose que les passerelles activées ET configurées", () => {
    expect(availableGateways(["STRIPE", "PAYPAL", "CRYPTO"])).toEqual(["STRIPE", "PAYPAL", "CRYPTO"]);
    expect(availableGateways(["CRYPTO"])).toEqual(["CRYPTO"]);
    expect(availableGateways([])).toEqual([]);
  });
});

describe("adaptateur crypto", () => {
  it("accepte un webhook signé et normalise le paiement", async () => {
    const { raw, headers } = signed(payment);
    expect(await cryptoProvider.parseWebhook(raw, headers)).toEqual({
      id: "evt1", kind: "payment.succeeded", orderId: "o1", paymentRef: "abcdef123456", subscriptionRef: null, amount: { cents: 1999, currency: "EUR" },
    });
  });

  it("refuse une signature absente, altérée ou trop ancienne", async () => {
    const { raw, headers } = signed(payment);
    await expect(cryptoProvider.parseWebhook(raw, new Headers())).rejects.toBeInstanceOf(WebhookSignatureError);
    await expect(cryptoProvider.parseWebhook(raw.replace("1999", "1"), headers)).rejects.toBeInstanceOf(WebhookSignatureError);
    const old = signed(payment, Math.floor(Date.now() / 1000) - 3600);
    await expect(cryptoProvider.parseWebhook(old.raw, old.headers)).rejects.toBeInstanceOf(WebhookSignatureError);
  });

  it("ignore une transaction non confirmée", async () => {
    const { raw, headers } = signed({ ...payment, status: "pending" });
    expect((await cryptoProvider.parseWebhook(raw, headers)).kind).toBe("ignored");
  });
});

describe("remboursement partiel Stripe", () => {
  it("est ignoré", async () => {
    const Stripe = (await import("stripe")).default;
    const payload = JSON.stringify({ id: "evt", object: "event", type: "charge.refunded", data: { object: { refunded: false, payment_intent: "pi" } } });
    const signature = new Stripe("sk_test_unit").webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET! });
    expect((await stripeProvider.parseWebhook(payload, new Headers({ "stripe-signature": signature }))).kind).toBe("ignored");
  });
});

describe("adaptateur PayPal (API simulée)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const headers = new Headers({
    "paypal-auth-algo": "a", "paypal-cert-url": "c", "paypal-transmission-id": "i", "paypal-transmission-sig": "s", "paypal-transmission-time": "t",
  });

  function stubPaypal(verification = "SUCCESS") {
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body ?? "") });
      const data = url.includes("oauth2") ? { access_token: "tok", expires_in: 3600 }
        : url.includes("verify-webhook") ? { verification_status: verification }
        : url.includes("/v2/checkout/orders") ? { id: "PP1", links: [{ rel: "payer-action", href: "https://paypal.test/approve" }] }
        : {};
      return new Response(JSON.stringify(data), { status: 200 });
    }));
    return calls;
  }
  const event = (type: string, resource: unknown) => JSON.stringify({ id: "WH1", event_type: type, resource });

  it("crée une commande avec le montant remisé et l'id de commande", async () => {
    const calls = stubPaypal();
    const res = await paypalProvider.createCheckout({
      orderId: "o1", currency: "EUR", discountCents: 200, successUrl: "http://x/ok", cancelUrl: "http://x/no",
      lines: [{ name: "VIP", unitAmountCents: 1000, quantity: 2 }],
    });
    expect(res).toEqual({ gatewayRef: "PP1", url: "https://paypal.test/approve" });
    const body = JSON.parse(calls.at(-1)!.body);
    expect(body.purchase_units[0]).toEqual({ custom_id: "o1", amount: { currency_code: "EUR", value: "18.00" } });
  });

  it("vérifie la signature sur le corps brut puis normalise la capture", async () => {
    const calls = stubPaypal();
    const raw = event("PAYMENT.CAPTURE.COMPLETED", { id: "CAP1", custom_id: "o1", amount: { value: "19.99", currency_code: "EUR" } });
    expect(await paypalProvider.parseWebhook(raw, headers)).toEqual({
      id: "WH1", kind: "payment.succeeded", orderId: "o1", paymentRef: "CAP1", subscriptionRef: null, amount: { cents: 1999, currency: "EUR" },
    });
    expect(calls.find((c) => c.url.includes("verify-webhook"))!.body).toContain(`"webhook_event":${raw}`);
  });

  it("rejette une vérification en échec ou des en-têtes manquants", async () => {
    stubPaypal("FAILURE");
    const raw = event("PAYMENT.CAPTURE.COMPLETED", {});
    await expect(paypalProvider.parseWebhook(raw, headers)).rejects.toBeInstanceOf(WebhookSignatureError);
    await expect(paypalProvider.parseWebhook(raw, new Headers())).rejects.toBeInstanceOf(WebhookSignatureError);
  });

  it("encaisse une commande approuvée", async () => {
    const calls = stubPaypal();
    expect((await paypalProvider.parseWebhook(event("CHECKOUT.ORDER.APPROVED", { id: "PP1" }), headers)).kind).toBe("ignored");
    expect(calls.some((c) => c.url.endsWith("/v2/checkout/orders/PP1/capture"))).toBe(true);
  });

  it("traduit remboursements et litiges", async () => {
    stubPaypal();
    const refund = event("PAYMENT.CAPTURE.REFUNDED", { id: "R1", amount: { value: "5.00", currency_code: "EUR" }, links: [{ rel: "up", href: "https://api/v2/payments/captures/CAP1" }] });
    expect(await paypalProvider.parseWebhook(refund, headers)).toMatchObject({ kind: "payment.refunded", paymentRef: "CAP1", amountCents: 500 });
    const dispute = event("CUSTOMER.DISPUTE.CREATED", { disputed_transactions: [{ seller_transaction_id: "CAP1" }] });
    expect(await paypalProvider.parseWebhook(dispute, headers)).toMatchObject({ kind: "payment.disputed", paymentRef: "CAP1" });
  });
});
