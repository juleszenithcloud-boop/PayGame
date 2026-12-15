import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";
import { generateApiKey } from "@/lib/server-auth";

export const runtime = "nodejs";

const schema = z.object({ action: z.enum(["regenerate", "revoke"]) });

export const PATCH = admin<{ id: string }>(async (req, { params }) => {
  const store = await requireStore();
  const { action } = schema.parse(await readJson(req));
  const server = await db.gameServer.findFirst({ where: { id: params.id, storeId: store.id } });
  if (!server) throw new ApiError(404, "Serveur introuvable", "not_found");

  if (action === "revoke") {
    await db.gameServer.update({ where: { id: server.id }, data: { revokedAt: new Date(), online: false } });
    return json({ ok: true });
  }
  const { key, hash, hint } = generateApiKey();
  await db.gameServer.update({
    where: { id: server.id },
    data: { apiKeyHash: hash, apiKeyHint: hint, revokedAt: null, online: false },
  });
  return json({ apiKey: key });
});
