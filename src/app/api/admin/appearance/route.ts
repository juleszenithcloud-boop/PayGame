import { admin, requireStore } from "@/lib/admin-api";
import { appearanceSchema } from "@/lib/appearance";
import { db } from "@/lib/db";
import { json, readJson } from "@/lib/http";

export const runtime = "nodejs";

export const PATCH = admin(async (req) => {
  const store = await requireStore();
  const data = appearanceSchema.parse(await readJson(req));
  await db.store.update({ where: { id: store.id }, data });
  return json({ ok: true });
});
