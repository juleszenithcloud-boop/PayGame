import { createHash, timingSafeEqual } from "node:crypto";
import { expireDueSubscriptions } from "@/lib/engine/subscriptions";
import { env } from "@/lib/env";
import { ApiError, handleError, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sha = (v: string) => createHash("sha256").update(v).digest();

/** Appelée par un cron avec `Authorization: Bearer <CRON_SECRET>`. */
export async function POST(req: Request) {
  try {
    const secret = env().CRON_SECRET;
    if (!secret) throw new ApiError(503, "CRON_SECRET non configuré", "cron_disabled");
    const given = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
    if (!timingSafeEqual(sha(given), sha(secret))) throw new ApiError(401, "Non autorisé", "unauthorized");
    return json(await expireDueSubscriptions());
  } catch (err) {
    return handleError(err);
  }
}
