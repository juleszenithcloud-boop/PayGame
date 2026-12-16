import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

// Relance un job FAILED : retour en file, compteur remis à zéro.
export const POST = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const job = await db.deliveryJob.findFirst({ where: { id: params.id, order: { storeId: store.id } } });
  if (!job) throw new ApiError(404, "Job introuvable", "not_found");
  if (job.status !== "FAILED") throw new ApiError(409, "Seuls les jobs FAILED peuvent être relancés", "not_failed");

  await db.$transaction([
    db.deliveryJob.update({
      where: { id: job.id },
      data: { status: "QUEUED", attempts: 0, availableAt: new Date(), lockedAt: null },
    }),
    db.order.updateMany({ where: { id: job.orderId, status: "PARTIALLY_DELIVERED" }, data: { status: "PAID" } }),
  ]);
  return json({ ok: true });
});
