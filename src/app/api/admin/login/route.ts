import { z } from "zod";
import { NextResponse } from "next/server";
import { isSecretValid } from "@/lib/admin-auth";
import { setSession } from "@/lib/admin-cookie";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { ApiError, clientIp, handleError, readJson } from "@/lib/http";

export const runtime = "nodejs";

// Compare toujours un condensé : le temps de réponse ne révèle pas si l'e-mail existe.
const DUMMY_HASH = hashPassword("aucun-compte");

// Limiteur anti brute-force en mémoire : 5 essais / minute / IP.
const attempts = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  attempts.set(ip, recent);
  return recent.length > 5;
}

export async function POST(req: Request) {
  try {
    if (tooMany(clientIp(req) ?? "unknown")) throw new ApiError(429, "Trop de tentatives, réessayez dans une minute", "rate_limited");
    const body = z
      .union([z.object({ secret: z.string().min(1).max(200) }), z.object({ email: z.string().max(200), password: z.string().max(200) })])
      .parse(await readJson(req));
    let userId = "";
    if ("secret" in body) {
      if (!isSecretValid(body.secret)) throw new ApiError(401, "Secret incorrect", "unauthorized");
    } else {
      const user = await db.user.findUnique({ where: { email: body.email.trim().toLowerCase() } });
      if (!verifyPassword(body.password, user?.passwordHash ?? DUMMY_HASH) || !user?.passwordHash) throw new ApiError(401, "E-mail ou mot de passe incorrect", "unauthorized");
      userId = user.id;
    }

    return setSession(NextResponse.json({ ok: true }), req, userId);
  } catch (err) {
    return handleError(err);
  }
}
