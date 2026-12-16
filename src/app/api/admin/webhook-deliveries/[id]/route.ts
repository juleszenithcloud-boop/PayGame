import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

// Relance un envoi FAILED.
export const POST = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const res = await db.webhookDelivery.updateMany({
    where: { id: params.id, status: "FAILED", endpoint: { storeId: store.id } },
    data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date() },
  });
  if (!res.count) throw new ApiError(404, "Envoi en échec introuvable", "not_found");
  return json({ ok: true });
});
