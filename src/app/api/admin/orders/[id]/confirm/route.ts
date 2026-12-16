import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { markOrderPaid } from "@/lib/engine/delivery";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

// Validation manuelle d'un paiement crypto, après vérification de la transaction sur la blockchain.
export const POST = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  const { txHash } = z.object({ txHash: z.string().trim().min(8).max(200) }).parse(await readJson(req));
  const paymentRef = txHash.toLowerCase();
  const order = await db.order.findFirst({ where: { id: params.id, storeId: store.id, gateway: "CRYPTO" } });
  if (!order) throw new ApiError(404, "Commande crypto introuvable", "not_found");
  if (await db.order.findFirst({ where: { gateway: "CRYPTO", gatewayPaymentRef: paymentRef } })) {
    throw new ApiError(409, "Cette transaction a déjà réglé une commande", "tx_reused");
  }
  const paid = await db.$transaction((tx) => markOrderPaid(tx, { orderId: order.id, paymentRef, subscriptionRef: null }));
  if (!paid) throw new ApiError(409, "Commande déjà réglée", "not_pending");
  return json({ ok: true });
});
