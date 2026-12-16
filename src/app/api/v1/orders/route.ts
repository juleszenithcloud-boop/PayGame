import { z } from "zod";
import { v1 } from "@/lib/api-v1";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { normalizeId } from "@/lib/player-identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const query = z.object({
  player: z.string().min(1).max(64), // steamId64, license ou uuid
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Commandes d'un joueur, qu'il soit acheteur ou bénéficiaire d'un cadeau.
export const GET = v1(async (req, store) => {
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
  const id = normalizeId(q.player);
  const player = await db.player.findFirst({ where: { storeId: store.id, OR: [{ steamId64: id }, { license: id }, { uuid: id }] } });
  if (!player) throw new ApiError(404, "Joueur introuvable", "not_found");

  const orders = await db.order.findMany({
    where: { storeId: store.id, OR: [{ playerId: player.id }, { recipientId: player.id }] },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: q.limit,
  });
  return {
    player: { username: player.username, walletBalanceCents: player.walletBalance },
    orders: orders.map((o) => ({
      id: o.id,
      status: o.status,
      totalCents: o.totalCents,
      currency: o.currency,
      createdAt: o.createdAt,
      gift: o.recipientId ? (o.playerId === player.id ? "sent" : "received") : null,
      items: o.items.map((i) => ({ name: i.name, quantity: i.quantity })),
    })),
  };
});
