import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json } from "@/lib/http";

export const runtime = "nodejs";

export const DELETE = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const res = await db.packageCommand.deleteMany({ where: { id: params.id, package: { storeId: store.id } } });
  if (res.count === 0) throw new ApiError(404, "Commande introuvable", "not_found");
  return json({ ok: true });
});
