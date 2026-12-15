import { admin, requireStore } from "@/lib/admin-api";
import { buildPackageData, packageSchema } from "@/lib/admin-packages";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

// Remplacement complet (champs + serveurs cibles) dans une transaction.
export const PATCH = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  if (!(await db.package.findFirst({ where: { id: params.id, storeId: store.id } }))) {
    throw new ApiError(404, "Pack introuvable", "not_found");
  }
  const { data, serverIds } = await buildPackageData(store.id, packageSchema.parse(await readJson(req)));
  await db.$transaction([
    db.package.update({ where: { id: params.id }, data }),
    db.packageServer.deleteMany({ where: { packageId: params.id } }),
    db.packageServer.createMany({ data: serverIds.map((serverId) => ({ packageId: params.id, serverId })) }),
  ]);
  return json({ ok: true });
});
