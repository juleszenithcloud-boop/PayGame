import { Prisma, type PaymentGateway } from "@prisma/client";
import { db } from "./db";
import { markOrderDisputed, markOrderPaid, refundOrder, type Tx } from "./engine/delivery";
import { expireSubscription, renewSubscription } from "./engine/subscriptions";
import { handleError, json } from "./http";
import { WebhookSignatureError, type PaidAmount, type PaymentEvent, type PaymentProvider } from "./providers/types";

/** Une passerelle ne peut régler que ses propres commandes, au moins au montant et à la devise attendus. */
async function payableOrder(tx: Tx, gateway: PaymentGateway, orderId: string, amount?: PaidAmount, paymentRef?: string | null) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || order.gateway !== gateway) return reject(`commande ${orderId} inconnue pour ${gateway}`);
  if (amount && (amount.currency !== order.currency || amount.cents < order.totalCents)) {
    return reject(`montant insuffisant pour ${orderId} : ${amount.cents} ${amount.currency}`);
  }
  if (paymentRef && (await tx.order.findFirst({ where: { gateway, gatewayPaymentRef: paymentRef, id: { not: orderId } } }))) {
    return reject(`référence de paiement déjà utilisée : ${paymentRef}`);
  }
  return order;
}

function reject(reason: string): null {
  console.warn(`[webhook] paiement ignoré : ${reason}`);
  return null;
}

async function apply(tx: Tx, gateway: PaymentGateway, event: PaymentEvent): Promise<void> {
  switch (event.kind) {
    case "payment.succeeded":
      if (await payableOrder(tx, gateway, event.orderId, event.amount, event.paymentRef)) {
        await markOrderPaid(tx, { orderId: event.orderId, paymentRef: event.paymentRef, subscriptionRef: event.subscriptionRef });
      }
      break;
    case "subscription.payment": {
      const order = await payableOrder(tx, gateway, event.orderId, event.amount);
      if (!order) break;
      const first = await markOrderPaid(tx, { orderId: order.id, paymentRef: event.paymentRef, subscriptionRef: event.subscriptionRef });
      if (!first && event.periodEnd) await renewSubscription(tx, event.subscriptionRef, event.periodEnd);
      break;
    }
    case "payment.refunded": {
      const order = await tx.order.findFirst({ where: { gateway, gatewayPaymentRef: event.paymentRef } });
      if (!order) break;
      if (event.amountCents !== undefined && event.amountCents < order.totalCents) {
        console.warn(`[webhook] remboursement partiel ignoré pour ${order.id}`);
        break;
      }
      await refundOrder(tx, order.id);
      break;
    }
    case "payment.disputed":
      await markOrderDisputed(tx, event.paymentRef, gateway);
      break;
    case "subscription.renewed":
      await renewSubscription(tx, event.subscriptionRef, event.periodEnd);
      break;
    case "subscription.ended":
      await expireSubscription(tx, event.subscriptionRef);
      break;
    case "ignored":
      break;
  }
}

/** Pipeline commun : signature sur le corps brut, puis marqueur d'idempotence + effets dans une transaction. */
export async function handleWebhook(provider: PaymentProvider, req: Request) {
  const raw = await req.text();

  let event: PaymentEvent;
  try {
    if (!provider.isConfigured() && provider.gateway !== "STRIPE") {
      return json({ error: "gateway_disabled" }, { status: 503 });
    }
    event = await provider.parseWebhook(raw, req.headers);
  } catch (err) {
    if (err instanceof WebhookSignatureError) return json({ error: "invalid_signature" }, { status: 400 });
    return handleError(err);
  }

  const gateway = provider.gateway;
  try {
    const duplicate = await db.$transaction(
      async (tx) => {
        try {
          await tx.processedWebhookEvent.create({ data: { gateway, eventId: event.id, type: event.kind } });
        } catch (err) {
          if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return true;
          throw err;
        }
        await apply(tx, gateway, event);
        return false;
      },
      { timeout: 15_000 },
    );
    return json({ received: true, duplicate });
  } catch (err) {
    return handleError(err);
  }
}
