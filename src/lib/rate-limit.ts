import { ApiError, clientIp } from "./http";

/**
 * Limiteur à fenêtre fixe, en mémoire (une instance). Derrière plusieurs instances,
 * ajoutez aussi une limite au niveau du reverse proxy.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export function hit(key: string, limit: number, windowMs = 60_000, now = Date.now()): boolean {
  if (windows.size > 10_000) for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  return ++current.count <= limit;
}

export const resetRateLimits = () => windows.clear();

/** Dernière adresse de X-Forwarded-For : celle ajoutée par le proxy de confiance, pas celle choisie par le client. */
function peer(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || clientIp(req) || "unknown";
}

/** Limite par IP, doublée d'un plafond global (contre la rotation d'adresses falsifiées). */
export function rateLimit(req: Request, scope: string, perIp: number): void {
  if (perIp <= 0) return;
  if (!hit(`${scope}:${peer(req)}`, perIp) || !hit(`${scope}:*`, perIp * 20)) {
    throw new ApiError(429, "Trop de requêtes, réessayez dans une minute", "rate_limited");
  }
}
