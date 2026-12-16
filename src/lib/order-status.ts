import { db } from "./db";

/** Vue PUBLIQUE d'une commande : ni commandes serveur, ni logs, ni e-mail, IP ou identifiants de jeu. */
export async function getPublicOrder(id: string) {
  const order = await db.order.findUnique({
    where: { id },
    include: { items: true, recipient: true, jobs: { where: { trigger: "PURCHASE" }, orderBy: { createdAt: "asc" } } },
  });
  if (!order) return null;
  return {
    id: order.id,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
    items: order.items.map((i) => ({ name: i.name, quantity: i.quantity })),
    giftFor: order.recipient?.username ?? null,
    deliveries: order.jobs.map((j) => ({ status: j.status, deliveredAt: j.deliveredAt?.toISOString() ?? null })),
  };
}

export type PublicOrder = NonNullable<Awaited<ReturnType<typeof getPublicOrder>>>;
