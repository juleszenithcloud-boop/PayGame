import type { Store } from "@prisma/client";
import { authenticateStore } from "./api-keys";
import { env } from "./env";
import { handleError, json } from "./http";
import { hit, rateLimit } from "./rate-limit";

/** Route v1 : limite par IP (avant auth, anti brute-force) puis par clé. */
export function v1(fn: (req: Request, store: Store) => Promise<object>) {
  return async (req: Request) => {
    try {
      const limit = env().RATE_LIMIT_API;
      rateLimit(req, "api-v1", limit);
      const { store, keyId } = await authenticateStore(req);
      if (limit > 0 && !hit(`api-key:${keyId}`, limit)) return json({ error: "rate_limited" }, { status: 429 });
      return json(await fn(req, store), { headers: { "cache-control": "no-store" } });
    } catch (err) {
      return handleError(err);
    }
  };
}
