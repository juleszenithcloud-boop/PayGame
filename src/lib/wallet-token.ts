import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Preuve qu'un acheteur est bien le joueur : un SteamID est public, il ne suffit pas pour dépenser un solde.
 * Jeton signé et court, émis uniquement à un serveur de jeu authentifié pour un joueur connecté.
 */
export const WALLET_TOKEN_TTL_SECONDS = 15 * 60;

const sign = (payload: string) => createHmac("sha256", env().API_KEY_PEPPER).update(`wallet:${payload}`).digest("hex");

export function createWalletToken(playerId: string, now = Date.now()): string {
  const payload = `${playerId}.${Math.floor(now / 1000) + WALLET_TOKEN_TTL_SECONDS}`;
  return `${payload}.${sign(payload)}`;
}

/** Retourne l'identifiant du joueur, ou null si le jeton est invalide ou expiré. */
export function verifyWalletToken(token: string, now = Date.now()): string | null {
  const [playerId, exp, sig] = token.split(".");
  if (!playerId || !exp || !sig || Number(exp) < now / 1000) return null;
  const expected = sign(`${playerId}.${exp}`);
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? playerId : null;
}
