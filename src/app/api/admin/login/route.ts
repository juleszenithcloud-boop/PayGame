import { z } from "zod";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, SESSION_TTL_SECONDS, createSessionToken, isSecretValid } from "@/lib/admin-auth";
import { ApiError, clientIp, handleError, readJson } from "@/lib/http";

export const runtime = "nodejs";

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
    const { secret } = z.object({ secret: z.string().min(1).max(200) }).parse(await readJson(req));
    if (!isSecretValid(secret)) throw new ApiError(401, "Secret incorrect", "unauthorized");

    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, createSessionToken(), {
      httpOnly: true,
      sameSite: "strict",
      secure: req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    return res;
  } catch (err) {
    return handleError(err);
  }
}
