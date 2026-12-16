import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, handleError, json, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { verifyWalletToken } from "@/lib/wallet-token";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    rateLimit(req, "wallet-balance", 30);
    const { token } = z.object({ token: z.string().max(200) }).parse(await readJson(req));
    const playerId = verifyWalletToken(token);
    const player = playerId ? await db.player.findUnique({ where: { id: playerId }, include: { store: true } }) : null;
    if (!player) throw new ApiError(401, "Jeton wallet invalide ou expiré", "wallet_auth");
    const { username, steamId64, license, uuid } = player;
    return json({ balanceCents: player.walletBalance, currency: player.store.currency, player: { username, steamId64, license, uuid } });
  } catch (err) {
    return handleError(err);
  }
}
