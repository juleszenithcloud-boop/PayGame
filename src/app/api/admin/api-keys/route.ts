import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { generateStoreKey } from "@/lib/api-keys";
import { db } from "@/lib/db";
import { json, readJson } from "@/lib/http";

export const runtime = "nodejs";

export const POST = admin(async (req) => {
  const store = await requireStore();
  const { name } = z.object({ name: z.string().trim().min(1).max(60) }).parse(await readJson(req));
  const { key, hash, hint } = generateStoreKey();
  const created = await db.apiKey.create({ data: { storeId: store.id, name, keyHash: hash, keyHint: hint } });
  return json({ id: created.id, apiKey: key }, { status: 201 });
});
