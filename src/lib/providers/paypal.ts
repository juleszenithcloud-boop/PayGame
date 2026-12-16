import { z } from "zod";
import { env } from "../env";
import {
  WebhookSignatureError,
  type CheckoutSession,
  type CreateCheckoutInput,
  type PaymentEvent,
  type PaymentProvider,
} from "./types";

const base = () => (env().PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

let token: { value: string; expiresAt: number; client: string } | undefined;

async function accessToken(): Promise<string> {
  const { PAYPAL_CLIENT_ID: id, PAYPAL_CLIENT_SECRET: secret } = env();
  if (token && token.client === id && token.expiresAt > Date.now()) return token.value;
  const res = await fetch(`${base()}/v1/oauth2/token`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`PayPal : authentification refusée (HTTP ${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000, client: id! };
  return token.value;
}

/** Appel authentifié. `requestId` = clé d'idempotence PayPal. */
async function call<T>(path: string, options: { body?: string; requestId?: string } = {}): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: options.body === undefined ? "GET" : "POST",
    headers: {
      authorization: `Bearer ${await accessToken()}`,
      "content-type": "application/json",
      ...(options.requestId ? { "paypal-request-id": options.requestId } : {}),
    },
    body: options.body,
  });
  const data = (await res.json().catch(() => ({}))) as T & { details?: { issue?: string }[] };
  if (!res.ok) {
    // Capture rejouée : déjà faite, ce n'est pas une erreur.
    if (data.details?.some((d) => d.issue === "ORDER_ALREADY_CAPTURED")) return data;
    throw new Error(`PayPal : ${path} a échoué (HTTP ${res.status})`);
  }
  return data;
}

const money = (cents: number) => (cents / 100).toFixed(2);
const toCents = (value: string) => Math.round(Number(value) * 100);
type Link = { rel: string; href: string };
const linkOf = (links: Link[] | undefined, ...rels: string[]) => links?.find((l) => rels.includes(l.rel))?.href;

const eventSchema = z.object({ id: z.string().min(1), event_type: z.string(), resource: z.record(z.unknown()) });

interface Resource {
  id?: string;
  custom_id?: string;
  custom?: string;
  billing_agreement_id?: string;
  amount?: { value?: string; currency_code?: string; total?: string; currency?: string };
  links?: Link[];
  disputed_transactions?: { seller_transaction_id?: string }[];
}

async function verify(raw: string, headers: Headers): Promise<void> {
  const fields = {
    auth_algo: headers.get("paypal-auth-algo"),
    cert_url: headers.get("paypal-cert-url"),
    transmission_id: headers.get("paypal-transmission-id"),
    transmission_sig: headers.get("paypal-transmission-sig"),
    transmission_time: headers.get("paypal-transmission-time"),
    webhook_id: env().PAYPAL_WEBHOOK_ID,
  };
  if (Object.values(fields).some((v) => !v)) throw new WebhookSignatureError("En-têtes de signature PayPal manquants");
  // Le corps brut est inséré tel quel : une re-sérialisation peut invalider la signature.
  const body = `${JSON.stringify(fields).slice(0, -1)},"webhook_event":${raw}}`;
  const res = await call<{ verification_status?: string }>("/v1/notifications/verify-webhook-signature", { body });
  if (res.verification_status !== "SUCCESS") throw new WebhookSignatureError("Signature PayPal invalide");
}

async function createSubscription(input: CreateCheckoutInput): Promise<CheckoutSession> {
  const line = input.lines[0]!;
  const product = await call<{ id: string }>("/v1/catalogs/products", {
    requestId: `product_${input.orderId}`,
    body: JSON.stringify({ name: line.name, type: "DIGITAL" }),
  });
  const plan = await call<{ id: string }>("/v1/billing/plans", {
    requestId: `plan_${input.orderId}`,
    body: JSON.stringify({
      product_id: product.id,
      name: line.name,
      billing_cycles: [
        {
          frequency: { interval_unit: line.recurring!.interval.toUpperCase(), interval_count: line.recurring!.intervalCount },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0,
          pricing_scheme: { fixed_price: { value: money(line.unitAmountCents), currency_code: input.currency } },
        },
      ],
      payment_preferences: { auto_bill_outstanding: true },
    }),
  });
  const sub = await call<{ id: string; links: Link[] }>("/v1/billing/subscriptions", {
    requestId: `checkout_${input.orderId}`,
    body: JSON.stringify({
      plan_id: plan.id,
      custom_id: input.orderId,
      application_context: { return_url: input.successUrl, cancel_url: input.cancelUrl, user_action: "SUBSCRIBE_NOW" },
    }),
  });
  const url = linkOf(sub.links, "approve");
  if (!url) throw new Error("PayPal n'a pas retourné d'URL d'approbation");
  return { gatewayRef: sub.id, url };
}

export const paypalProvider: PaymentProvider = {
  gateway: "PAYPAL",

  isConfigured: () => !!(env().PAYPAL_CLIENT_ID && env().PAYPAL_CLIENT_SECRET && env().PAYPAL_WEBHOOK_ID),

  async createCheckout(input) {
    if (input.lines.some((l) => l.recurring)) return createSubscription(input);
    const total = input.lines.reduce((s, l) => s + l.unitAmountCents * l.quantity, 0) - input.discountCents;
    const order = await call<{ id: string; links: Link[] }>("/v2/checkout/orders", {
      requestId: `checkout_${input.orderId}`,
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{ custom_id: input.orderId, amount: { currency_code: input.currency, value: money(total) } }],
        payment_source: { paypal: { experience_context: { return_url: input.successUrl, cancel_url: input.cancelUrl, user_action: "PAY_NOW" } } },
      }),
    });
    const url = linkOf(order.links, "payer-action", "approve");
    if (!url) throw new Error("PayPal n'a pas retourné d'URL d'approbation");
    return { gatewayRef: order.id, url };
  },

  async parseWebhook(raw, headers): Promise<PaymentEvent> {
    let parsed: z.infer<typeof eventSchema>;
    try {
      parsed = eventSchema.parse(JSON.parse(raw));
    } catch {
      throw new WebhookSignatureError("Corps PayPal illisible");
    }
    await verify(raw, headers);

    const { id, event_type: type } = parsed;
    const r = parsed.resource as Resource;
    const ignored: PaymentEvent = { id, kind: "ignored" };

    switch (type) {
      case "CHECKOUT.ORDER.APPROVED":
        // L'acheteur a approuvé : on encaisse. PAYMENT.CAPTURE.COMPLETED confirmera le paiement.
        if (r.id) await call(`/v2/checkout/orders/${encodeURIComponent(r.id)}/capture`, { body: "{}", requestId: `capture_${r.id}` });
        return ignored;
      case "PAYMENT.CAPTURE.COMPLETED": {
        if (!r.id || !r.custom_id || !r.amount?.value || !r.amount.currency_code) return ignored;
        return {
          id,
          kind: "payment.succeeded",
          orderId: r.custom_id,
          paymentRef: r.id,
          subscriptionRef: null,
          amount: { cents: toCents(r.amount.value), currency: r.amount.currency_code },
        };
      }
      case "PAYMENT.SALE.COMPLETED": {
        const subRef = r.billing_agreement_id;
        const orderId = r.custom ?? r.custom_id;
        if (!r.id || !subRef || !orderId || !r.amount?.total || !r.amount.currency) return ignored;
        const sub = await call<{ billing_info?: { next_billing_time?: string } }>(`/v1/billing/subscriptions/${encodeURIComponent(subRef)}`);
        const next = sub.billing_info?.next_billing_time;
        return {
          id,
          kind: "subscription.payment",
          orderId,
          subscriptionRef: subRef,
          paymentRef: r.id,
          periodEnd: next ? new Date(next) : null,
          amount: { cents: toCents(r.amount.total), currency: r.amount.currency },
        };
      }
      case "PAYMENT.CAPTURE.REFUNDED":
      case "PAYMENT.CAPTURE.REVERSED":
      case "PAYMENT.SALE.REFUNDED":
      case "PAYMENT.SALE.REVERSED": {
        // La ressource est le remboursement : le lien « up » désigne le paiement d'origine.
        const up = linkOf(r.links, "up", "sale")?.split("/").pop();
        const paymentRef = up ?? (type === "PAYMENT.CAPTURE.REVERSED" ? r.id : undefined);
        if (!paymentRef) return ignored;
        const value = r.amount?.value ?? r.amount?.total;
        return { id, kind: "payment.refunded", paymentRef, ...(value ? { amountCents: Math.abs(toCents(value)) } : {}) };
      }
      case "CUSTOMER.DISPUTE.CREATED": {
        const ref = r.disputed_transactions?.[0]?.seller_transaction_id;
        return ref ? { id, kind: "payment.disputed", paymentRef: ref } : ignored;
      }
      // CANCELLED arrête les futurs prélèvements mais la période payée reste due : le cron l'expirera.
      case "BILLING.SUBSCRIPTION.EXPIRED":
        return r.id ? { id, kind: "subscription.ended", subscriptionRef: r.id } : ignored;
      default:
        return ignored;
    }
  },
};
