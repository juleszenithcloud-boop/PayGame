import { createHmac, randomBytes } from "node:crypto";
import type { GameServer } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { ApiError } from "./http";

const KEY_PREFIX = "pgk_";

/** Hash HMAC-SHA256 « poivré » : seule cette empreinte est stockée en base. */
export function hashApiKey(key: string): string {
  return createHmac("sha256", env().API_KEY_PEPPER).update(key).digest("hex");
}

/** Génère une clé serveur. `key` n'est affichée qu'une fois, seul `hash` est stocké. */
export function generateApiKey(): { key: string; hash: string; hint: string } {
  const key = KEY_PREFIX + randomBytes(32).toString("base64url");
  return { key, hash: hashApiKey(key), hint: key.slice(-4) };
}

/** Authentifie `Authorization: Bearer <SERVER_API_KEY>` et marque le serveur en ligne. */
export async function authenticateServer(req: Request): Promise<GameServer> {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer (pgk_[A-Za-z0-9_-]{20,128})$/.exec(header);
  if (!match?.[1]) throw new ApiError(401, "Clé API manquante ou invalide", "unauthorized");

  const server = await db.gameServer.findUnique({ where: { apiKeyHash: hashApiKey(match[1]) } });
  if (!server || server.revokedAt) throw new ApiError(401, "Clé API manquante ou invalide", "unauthorized");

  return db.gameServer.update({
    where: { id: server.id },
    data: { online: true, lastSeenAt: new Date() },
  });
}
