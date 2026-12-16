import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { env } from "./env";

export const ADMIN_COOKIE = "pg_admin";
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

const sha = (v: string) => createHash("sha256").update(v).digest();
const hmac = (v: string) => createHmac("sha256", env().ADMIN_SECRET).update(`admin-session:${v}`).digest("hex");

/** Comparaison en temps constant du secret saisi avec ADMIN_SECRET. */
export function isSecretValid(candidate: string): boolean {
  return timingSafeEqual(sha(candidate), sha(env().ADMIN_SECRET));
}

/**
 * Jeton signé : `<expiration>.<compte>.<hmac>`. Compte vide = connexion par ADMIN_SECRET
 * (l'opérateur de l'installation). Aucun secret n'est stocké côté client.
 */
export function createSessionToken(userId = ""): string {
  const payload = `${Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS}.${userId}`;
  return `${payload}.${hmac(payload)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [exp, userId, sig] = token.split(".");
  if (!exp || userId === undefined || !sig || Number(exp) < Date.now() / 1000) return false;
  const expected = hmac(`${exp}.${userId}`);
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

/** Compte du jeton ; `undefined` si le jeton est invalide. */
export function sessionUserId(token: string | undefined): string | undefined {
  return verifySessionToken(token) ? token!.split(".")[1] : undefined;
}

/** Jeton valide, et émis après le dernier changement de mot de passe du compte. */
export async function isSessionLive(token: string | undefined): Promise<boolean> {
  const userId = sessionUserId(token);
  if (userId === undefined) return false;
  const account = userId
    ? await db.user.findUnique({ where: { id: userId }, select: { sessionsValidAfter: true } })
    : (await db.store.findFirst({ orderBy: { createdAt: "asc" }, select: { owner: { select: { sessionsValidAfter: true } } } }))?.owner ?? { sessionsValidAfter: null };
  if (!account) return false;
  const issuedAt = Number(token!.split(".")[0]) - SESSION_TTL_SECONDS;
  return !account.sessionsValidAfter || issuedAt >= Math.floor(account.sessionsValidAfter.getTime() / 1000);
}

function cookieFromHeader(header: string | null): string | undefined {
  return header
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ADMIN_COOKIE}=`))
    ?.slice(ADMIN_COOKIE.length + 1);
}

/** API : cookie de session OU `Authorization: Bearer <ADMIN_SECRET>` (scripts, curl). */
export async function isAdminRequest(req: Request): Promise<boolean> {
  const bearer = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (bearer && isSecretValid(bearer)) return true;
  return isSessionLive(cookieFromHeader(req.headers.get("cookie")));
}

/** Compte connecté dans la requête en cours ; vide ou absent = opérateur (ADMIN_SECRET, Bearer). */
export async function currentUserId(): Promise<string | undefined> {
  try {
    return sessionUserId((await cookies()).get(ADMIN_COOKIE)?.value) || undefined;
  } catch {
    return undefined; // hors requête (scripts, tests)
  }
}

export async function isAdminSession(): Promise<boolean> {
  return isSessionLive((await cookies()).get(ADMIN_COOKIE)?.value);
}

/** Garde de page : à appeler en tête de CHAQUE page /admin (un layout ne suffit pas). */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdminSession())) redirect("/admin/login");
}
