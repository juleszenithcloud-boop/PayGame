import { v1 } from "@/lib/api-v1";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAID = ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"];

export const GET = v1(async (_req, store) => {
  const [groups, players, pendingJobs, failedJobs] = await Promise.all([
    db.order.groupBy({ by: ["status", "gateway"], where: { storeId: store.id }, _count: true, _sum: { totalCents: true } }),
    db.player.count({ where: { storeId: store.id } }),
    db.deliveryJob.count({ where: { status: { in: ["QUEUED", "IN_PROGRESS"] }, order: { storeId: store.id } } }),
    db.deliveryJob.count({ where: { status: "FAILED", order: { storeId: store.id } } }),
  ]);
  const paid = groups.filter((g) => PAID.includes(g.status));
  return {
    currency: store.currency,
    // Les dépenses wallet sont exclues : l'argent a été compté à la recharge.
    revenueCents: paid.filter((g) => g.gateway !== "WALLET").reduce((s, g) => s + (g._sum.totalCents ?? 0), 0),
    paidOrders: paid.reduce((s, g) => s + g._count, 0),
    ordersByStatus: groups.reduce<Record<string, number>>((acc, g) => ({ ...acc, [g.status]: (acc[g.status] ?? 0) + g._count }), {}),
    players,
    pendingDeliveries: pendingJobs,
    failedDeliveries: failedJobs,
  };
});
