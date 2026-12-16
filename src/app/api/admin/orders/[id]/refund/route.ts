import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { refundOrder } from "@/lib/engine/delivery";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

// Réservé aux commandes payées au wallet : les autres se remboursent depuis la passerelle (webhook).
export const POST = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const order = await db.order.findFirst({ where: { id: params.id, storeId: store.id, gateway: "WALLET" } });
  if (!order) throw new ApiError(404, "Commande wallet introuvable", "not_found");
  if (!(await db.$transaction((tx) => refundOrder(tx, order.id)))) {
    throw new ApiError(409, "Commande non remboursable", "not_refundable");
  }
  return json({ ok: true });
});
