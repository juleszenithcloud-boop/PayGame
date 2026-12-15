import { admin, requireStore } from "@/lib/admin-api";
import { buildPackageData, packageSchema } from "@/lib/admin-packages";
import { db } from "@/lib/db";
import { json, readJson } from "@/lib/http";

export const runtime = "nodejs";

export const POST = admin(async (req) => {
  const store = await requireStore();
  const { data, serverIds } = await buildPackageData(store.id, packageSchema.parse(await readJson(req)));
  const pkg = await db.package.create({
    data: {
      ...data,
      storeId: store.id,
      currency: store.currency,
      servers: { create: serverIds.map((serverId) => ({ serverId })) },
    },
  });
  return json({ id: pkg.id }, { status: 201 });
});
