import type { OrderStatus, Prisma } from "@prisma/client";

export const ORDER_STATUSES: OrderStatus[] = ["PENDING", "PAID", "DELIVERED", "PARTIALLY_DELIVERED", "REFUNDED", "DISPUTED"];

/** Filtre partagé par la liste admin et l'export CSV. `q` : pseudo, identifiant de jeu ou n° de commande. */
export function orderWhere(storeId: string, filters: { status?: string; q?: string }): Prisma.OrderWhereInput {
  const status = ORDER_STATUSES.find((s) => s === filters.status);
  const q = filters.q?.trim().slice(0, 100);
  const player: Prisma.PlayerWhereInput | null = q
    ? {
        OR: [
          { username: { contains: q, mode: "insensitive" } },
          { steamId64: q },
          { license: { contains: q.toLowerCase() } },
          { uuid: q.toLowerCase() },
        ],
      }
    : null;
  return {
    storeId,
    ...(status ? { status } : {}),
    ...(player ? { OR: [{ id: q }, { player }, { recipient: player }] } : {}),
  };
}
