import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../env";
import { WebhookSignatureError, type PaymentEvent, type PaymentProvider } from "./types";

/**
 * Crypto (LTC / USDC). PayGame ne surveille PAS la blockchain : la confirmation vient d'un webhook signé
 * (processeur de paiement ou script de surveillance), ou d'une validation manuelle dans l'admin.
 */
export const CRYPTO_SIGNATURE_HEADER = "x-paygame-signature";
const TOLERANCE_SECONDS = 300;

const hmac = (data: string) => createHmac("sha256", env().CRYPTO_WEBHOOK_SECRET!).update(data).digest("hex");

/** En-tête `t=<unix>,v1=<hmac_sha256("<t>.<corps>")>`. */
export function signCryptoPayload(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  return `t=${timestamp},v1=${hmac(`${timestamp}.${body}`)}`;
}

function verify(body: string, header: string | null): void {
  const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) throw new WebhookSignatureError("Signature crypto manquante ou mal formée");
  const [, t, sig] = match;
  if (Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_SECONDS) throw new WebhookSignatureError("Signature expirée");
  if (!timingSafeEqual(Buffer.from(sig!), Buffer.from(hmac(`${t}.${body}`)))) throw new WebhookSignatureError("Signature invalide");
}

const payloadSchema = z.object({
  id: z.string().min(1).max(200),
  status: z.enum(["pending", "confirmed", "refunded"]),
  orderId: z.string().min(1),
  txHash: z.string().trim().min(8).max(200),
  asset: z.enum(["LTC", "USDC"]),
  // Valeur reçue convertie dans la devise de la boutique, en centimes.
  amountCents: z.number().int().positive(),
  currency: z.string().length(3),
});

export function cryptoAddresses(): { asset: "LTC" | "USDC"; address: string; rate: number | null }[] {
  const e = env();
  const rate = (v: string | undefined) => (v && Number(v) > 0 ? Number(v) : null);
  return [
    ...(e.CRYPTO_LTC_ADDRESS ? [{ asset: "LTC" as const, address: e.CRYPTO_LTC_ADDRESS, rate: rate(e.CRYPTO_LTC_RATE) }] : []),
    ...(e.CRYPTO_USDC_ADDRESS ? [{ asset: "USDC" as const, address: e.CRYPTO_USDC_ADDRESS, rate: rate(e.CRYPTO_USDC_RATE) }] : []),
  ];
}

export const cryptoProvider: PaymentProvider = {
  gateway: "CRYPTO",

  isConfigured: () => (env().CRYPTO_WEBHOOK_SECRET?.length ?? 0) >= 16 && (!!env().CRYPTO_CHECKOUT_URL || cryptoAddresses().length > 0),

  async createCheckout(input) {
    const gatewayRef = `crypto_${input.orderId}`;
    const external = env().CRYPTO_CHECKOUT_URL;
    if (!external) return { gatewayRef, url: `${env().APP_URL}/checkout/crypto?order=${input.orderId}` };

    const amount = input.lines.reduce((s, l) => s + l.unitAmountCents * l.quantity, 0) - input.discountCents;
    const url = new URL(external);
    url.searchParams.set("order", input.orderId);
    url.searchParams.set("amount", String(amount));
    url.searchParams.set("currency", input.currency);
    url.searchParams.set("success_url", input.successUrl);
    url.searchParams.set("cancel_url", input.cancelUrl);
    url.searchParams.set("sig", hmac(`${input.orderId}.${amount}.${input.currency}`));
    return { gatewayRef, url: url.toString() };
  },

  async parseWebhook(raw, headers): Promise<PaymentEvent> {
    verify(raw, headers.get(CRYPTO_SIGNATURE_HEADER));
    let p: z.infer<typeof payloadSchema>;
    try {
      p = payloadSchema.parse(JSON.parse(raw));
    } catch {
      throw new WebhookSignatureError("Corps crypto invalide");
    }
    const paymentRef = p.txHash.toLowerCase();
    if (p.status === "confirmed") {
      return { id: p.id, kind: "payment.succeeded", orderId: p.orderId, paymentRef, subscriptionRef: null, amount: { cents: p.amountCents, currency: p.currency.toUpperCase() } };
    }
    if (p.status === "refunded") return { id: p.id, kind: "payment.refunded", paymentRef, amountCents: p.amountCents };
    return { id: p.id, kind: "ignored" };
  },
};
