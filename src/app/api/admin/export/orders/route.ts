import { admin, requireStore } from "@/lib/admin-api";
import { orderWhere } from "@/lib/admin-orders";
import { csvResponse, toCsv } from "@/lib/csv";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = admin(async (req) => {
  const store = await requireStore();
  const orders = await db.order.findMany({
    where: orderWhere(store.id, Object.fromEntries(new URL(req.url).searchParams)),
    include: { player: true, recipient: true, items: true },
    orderBy: { createdAt: "desc" },
    take: 10_000,
  });
  return csvResponse(
    "commandes",
    toCsv(
      ["commande", "date", "statut", "passerelle", "acheteur", "beneficiaire", "articles", "total", "devise"],
      orders.map((o) => [
        o.id, o.createdAt, o.status, o.gateway, o.player.username, o.recipient?.username,
        o.items.map((i) => `${i.quantity}x ${i.name}`).join(" | "), (o.totalCents / 100).toFixed(2), o.currency,
      ]),
    ),
  );
});
