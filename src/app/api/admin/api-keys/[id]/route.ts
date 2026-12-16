import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

export const DELETE = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const res = await db.apiKey.updateMany({ where: { id: params.id, storeId: store.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!res.count) throw new ApiError(404, "Clé introuvable", "not_found");
  return json({ ok: true });
});
