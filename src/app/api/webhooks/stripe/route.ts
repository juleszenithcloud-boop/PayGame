import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { markOrderDisputed, markOrderPaid, markOrderRefunded } from "@/lib/engine/delivery";
import { expireSubscription, renewSubscription } from "@/lib/engine/subscriptions";
import { handleError, json } from "@/lib/http";
import { WebhookSignatureError } from "@/lib/providers";
import { stripeProvider } from "@/lib/providers/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Le corps brut est indispensable à la vérification HMAC : ne jamais le parser avant.
  const raw = await req.text();

  let event;
  try {
    event = stripeProvider.parseWebhook(raw, req.headers.get("stripe-signature"));
  } catch (err) {
    if (err instanceof WebhookSignatureError) return json({ error: "invalid_signature" }, { status: 400 });
    return handleError(err);
  }

  try {
    // Marqueur d'idempotence + traitement dans UNE transaction : si le traitement échoue,
    // le marqueur est annulé et Stripe rejouera l'événement.
    const duplicate = await db
      .$transaction(async (tx) => {
        try {
          await tx.processedWebhookEvent.create({ data: { gateway: "STRIPE", eventId: event.id, type: event.kind } });
        } catch (err) {
          if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return true;
          throw err;
        }

        switch (event.kind) {
          case "payment.succeeded":
            await markOrderPaid(tx, { orderId: event.orderId, paymentRef: event.paymentRef, subscriptionRef: event.subscriptionRef });
            break;
          case "payment.refunded":
            await markOrderRefunded(tx, event.paymentRef);
            break;
          case "payment.disputed":
            await markOrderDisputed(tx, event.paymentRef);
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
        return false;
      }, { timeout: 15_000 });

    return json({ received: true, duplicate });
  } catch (err) {
    return handleError(err);
  }
}
