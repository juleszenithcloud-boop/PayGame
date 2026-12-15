import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

const schema = z.object({
  trigger: z.enum(["PURCHASE", "EXPIRATION", "REFUND"]),
  command: z.string().trim().min(1).max(500),
  requireOnline: z.boolean().default(false),
});

export const POST = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  if (!(await db.package.findFirst({ where: { id: params.id, storeId: store.id } }))) {
    throw new ApiError(404, "Pack introuvable", "not_found");
  }
  const body = schema.parse(await readJson(req));
  const position = await db.packageCommand.count({ where: { packageId: params.id } });
  const cmd = await db.packageCommand.create({ data: { ...body, packageId: params.id, position } });
  return json({ id: cmd.id }, { status: 201 });
});
