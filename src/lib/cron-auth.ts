import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./env";
import { ApiError } from "./http";

const sha = (v: string) => createHash("sha256").update(v).digest();

/** `Authorization: Bearer <CRON_SECRET>` ; 503 si non configuré. */
export function requireCron(req: Request): void {
  const secret = env().CRON_SECRET;
  if (!secret) throw new ApiError(503, "CRON_SECRET non configuré", "cron_disabled");
  const given = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!timingSafeEqual(sha(given), sha(secret))) throw new ApiError(401, "Non autorisé", "unauthorized");
}
