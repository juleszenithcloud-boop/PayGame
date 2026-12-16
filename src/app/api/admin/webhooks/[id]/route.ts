import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

export const PATCH = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  const { active } = z.object({ active: z.boolean() }).parse(await readJson(req));
  const res = await db.webhookEndpoint.updateMany({ where: { id: params.id, storeId: store.id }, data: { active } });
  if (!res.count) throw new ApiError(404, "Webhook introuvable", "not_found");
  return json({ ok: true });
});

export const DELETE = admin<{ id: string }>(async (_req, { params }) => {
  const store = await requireStore();
  const res = await db.webhookEndpoint.deleteMany({ where: { id: params.id, storeId: store.id } });
  if (!res.count) throw new ApiError(404, "Webhook introuvable", "not_found");
  return json({ ok: true });
});
