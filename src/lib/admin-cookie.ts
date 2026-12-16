import type { NextResponse } from "next/server";
import { ADMIN_COOKIE, SESSION_TTL_SECONDS, createSessionToken } from "./admin-auth";

export function setSession(res: NextResponse, req: Request, userId = ""): NextResponse {
  res.cookies.set(ADMIN_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    sameSite: "strict",
    secure: req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
