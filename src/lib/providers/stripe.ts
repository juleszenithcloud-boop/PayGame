import Stripe from "stripe";
import { env } from "../env";
import {
  WebhookSignatureError,
  type CheckoutSession,
  type CreateCheckoutInput,
  type PaymentEvent,
  type PaymentProvider,
} from "./types";

let client: Stripe | undefined;
const stripe = (): Stripe => (client ??= new Stripe(env().STRIPE_SECRET_KEY));

const idOf = (v: string | { id: string } | null | undefined): string | null =>
  typeof v === "string" ? v : (v?.id ?? null);

export const stripeProvider: PaymentProvider = {
  gateway: "STRIPE",

  isConfigured: () => !env().STRIPE_SECRET_KEY.includes("replace_me"),

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession> {
    const currency = input.currency.toLowerCase();
    const isSubscription = input.lines.some((l) => l.recurring);

    let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
    if (input.discountCents > 0) {
      const coupon = await stripe().coupons.create(
        { amount_off: input.discountCents, currency, duration: "once", name: "Remise PayGame" },
        { idempotencyKey: `coupon_${input.orderId}` },
      );
      discounts = [{ coupon: coupon.id }];
    }

    const session = await stripe().checkout.sessions.create(
      {
        mode: isSubscription ? "subscription" : "payment",
        client_reference_id: input.orderId,
        metadata: { orderId: input.orderId },
        ...(isSubscription ? {} : { payment_intent_data: { metadata: { orderId: input.orderId } } }),
        customer_email: input.customerEmail,
        discounts,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        line_items: input.lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency,
            unit_amount: l.unitAmountCents,
            product_data: { name: l.name },
            ...(l.recurring
              ? { recurring: { interval: l.recurring.interval, interval_count: l.recurring.intervalCount } }
              : {}),
          },
        })),
      },
      // Même commande => même session Stripe, même en cas de retry.
      { idempotencyKey: `checkout_${input.orderId}` },
    );

    if (!session.url) throw new Error("Stripe n'a pas retourné d'URL de paiement");
    return { gatewayRef: session.id, url: session.url };
  },

  async parseWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent> {
    const signature = headers.get("stripe-signature");
    if (!signature) throw new WebhookSignatureError("En-tête stripe-signature manquant");

    let event: Stripe.Event;
    try {
      event = stripe().webhooks.constructEvent(rawBody, signature, env().STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      throw new WebhookSignatureError(err instanceof Error ? err.message : "Signature invalide");
    }

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object;
        const orderId = s.client_reference_id ?? s.metadata?.orderId;
        if (!orderId || s.payment_status === "unpaid") return { id: event.id, kind: "ignored" };
        return {
          id: event.id,
          kind: "payment.succeeded",
          orderId,
          paymentRef: idOf(s.payment_intent),
          subscriptionRef: idOf(s.subscription),
          ...(s.amount_total != null && s.currency ? { amount: { cents: s.amount_total, currency: s.currency.toUpperCase() } } : {}),
        };
      }
      case "invoice.paid": {
        const inv = event.data.object;
        // La première facture est déjà couverte par checkout.session.completed.
        const sub = idOf(inv.subscription as string | { id: string } | null);
        const end = inv.lines.data[0]?.period?.end;
        if (inv.billing_reason !== "subscription_cycle" || !sub || !end) return { id: event.id, kind: "ignored" };
        return { id: event.id, kind: "subscription.renewed", subscriptionRef: sub, periodEnd: new Date(end * 1000) };
      }
      case "customer.subscription.deleted":
        return { id: event.id, kind: "subscription.ended", subscriptionRef: event.data.object.id };
      case "charge.refunded": {
        // Un remboursement partiel ne retire rien au joueur.
        if (event.data.object.refunded === false) return { id: event.id, kind: "ignored" };
        const ref = idOf(event.data.object.payment_intent);
        return ref ? { id: event.id, kind: "payment.refunded", paymentRef: ref } : { id: event.id, kind: "ignored" };
      }
      case "charge.dispute.created": {
        const ref = idOf(event.data.object.payment_intent);
        return ref ? { id: event.id, kind: "payment.disputed", paymentRef: ref } : { id: event.id, kind: "ignored" };
      }
      default:
        return { id: event.id, kind: "ignored" };
    }
  },
};
