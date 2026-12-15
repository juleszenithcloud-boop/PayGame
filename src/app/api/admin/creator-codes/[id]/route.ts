import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

export const PATCH = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  const { active } = z.object({ active: z.boolean() }).parse(await readJson(req));
  const res = await db.creatorCode.updateMany({ where: { id: params.id, storeId: store.id }, data: { active } });
  if (res.count === 0) throw new ApiError(404, "Code introuvable", "not_found");
  return json({ ok: true });
});
