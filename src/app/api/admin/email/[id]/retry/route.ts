import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

/** Remet un e-mail en échec dans la file. */
export const POST = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const res = await db.emailMessage.updateMany({
    where: { id: params.id, storeId: store.id, status: "FAILED" },
    data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), lastError: null },
  });
  if (!res.count) throw new ApiError(404, "E-mail en échec introuvable", "not_found");
  return json({ ok: true });
});
