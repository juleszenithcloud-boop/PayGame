import { NextResponse } from "next/server";
import { z } from "zod";
import { isSecretValid } from "@/lib/admin-auth";
import { admin, requireStore } from "@/lib/admin-api";
import { setSession } from "@/lib/admin-cookie";
import { db } from "@/lib/db";
import { ApiError, readJson } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  /** Mot de passe actuel, ou ADMIN_SECRET en cas d'oubli. */
  current: z.string().min(1).max(200),
  password: z.union([z.literal(""), z.string().min(8, "8 caractères minimum").max(200)]),
});

export const PATCH = admin(async (req) => {
  rateLimit(req, "account", 5);
  const store = await requireStore();
  const body = schema.parse(await readJson(req));
  const owner = await db.user.findUniqueOrThrow({ where: { id: store.ownerId } });
  if (!verifyPassword(body.current, owner.passwordHash) && !isSecretValid(body.current))
    throw new ApiError(403, "Mot de passe actuel incorrect", "forbidden");

  const other = await db.user.findUnique({ where: { email: body.email } });
  if (other && other.id !== owner.id) throw new ApiError(409, "Cet e-mail est déjà utilisé", "email_taken");

  await db.user.update({
    where: { id: owner.id },
    data: { email: body.email, ...(body.password && { passwordHash: hashPassword(body.password), sessionsValidAfter: new Date() }) },
  });
  // Les autres sessions sont coupées ; celle-ci reçoit un nouveau cookie.
  return setSession(NextResponse.json({ ok: true }), req, owner.id);
});
