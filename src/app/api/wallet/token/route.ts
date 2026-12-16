import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handleError, json, readJson } from "@/lib/http";
import { identityWhere, playerSchema } from "@/lib/player-identity";
import { authenticateServer } from "@/lib/server-auth";
import { createWalletToken } from "@/lib/wallet-token";

export const runtime = "nodejs";

// Appelée par le serveur de jeu (clé API) pour un joueur connecté : lui seul atteste l'identité.
export async function POST(req: Request) {
  try {
    const server = await authenticateServer(req);
    const p = z.object({ player: playerSchema }).parse(await readJson(req)).player;
    const store = await db.store.findUniqueOrThrow({ where: { id: server.storeId } });
    const player = await db.player.upsert({
      where: identityWhere(store.id, p),
      update: { username: p.username },
      create: { storeId: store.id, username: p.username, steamId64: p.steamId64, license: p.license, uuid: p.uuid },
    });
    const token = createWalletToken(player.id);
    return json({
      token,
      url: `${env().APP_URL}/?store=${store.slug}#wallet=${token}`,
      balanceCents: player.walletBalance,
      currency: store.currency,
    });
  } catch (err) {
    return handleError(err);
  }
}
