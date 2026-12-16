import { randomBytes } from "node:crypto";
import type { Store } from "@prisma/client";
import { db } from "./db";
import { ApiError } from "./http";
import { hashApiKey } from "./server-auth";

/** Clé API « boutique » (lecture seule, API v1), distincte des clés de serveurs de jeu. */
export function generateStoreKey(): { key: string; hash: string; hint: string } {
  const key = `pgs_${randomBytes(32).toString("base64url")}`;
  return { key, hash: hashApiKey(key), hint: key.slice(-4) };
}

export async function authenticateStore(req: Request): Promise<{ store: Store; keyId: string }> {
  const key = /^Bearer (pgs_[A-Za-z0-9_-]{20,128})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const found = key ? await db.apiKey.findUnique({ where: { keyHash: hashApiKey(key) }, include: { store: true } }) : null;
  if (!found || found.revokedAt) throw new ApiError(401, "Clé API manquante ou invalide", "unauthorized");
  await db.apiKey.update({ where: { id: found.id }, data: { lastUsedAt: new Date() } });
  return { store: found.store, keyId: found.id };
}
