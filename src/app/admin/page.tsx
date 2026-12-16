import Link from "next/link";
import { ActionButton } from "@/components/admin/actions";
import { StoreSetup } from "@/components/admin/forms";
import { ORDER_INCLUDE, OrdersTable } from "@/components/admin/orders-table";
import { formatPrice } from "@/components/shop/format";
import { Empty, PageTitle, Panel, btn } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const PAID = ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"] as const;
const GATEWAYS = { STRIPE: "Carte (Stripe)", PAYPAL: "PayPal", CRYPTO: "Crypto", WALLET: "Wallet" };

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-1.5 p-4 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3">
          <dt className="text-dim">{k}</dt>
          <dd className="font-mono">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 6);
  // Les achats au wallet sont exclus des revenus : l'argent a déjà été compté à la recharge.
  const cash = { storeId: store.id, status: { in: [...PAID] }, gateway: { not: "WALLET" as const } };

  const [orders, byStatus, jobs, todaySum, weekSum, failedJobs] = await Promise.all([
    db.order.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, take: 10, include: ORDER_INCLUDE }),
    db.order.groupBy({ by: ["status", "gateway"], where: { storeId: store.id }, _count: true, _sum: { totalCents: true } }),
    db.deliveryJob.groupBy({ by: ["status"], where: { order: { storeId: store.id } }, _count: true }),
    db.order.aggregate({ where: { ...cash, createdAt: { gte: today } }, _sum: { totalCents: true } }),
    db.order.aggregate({ where: { ...cash, createdAt: { gte: weekStart } }, _sum: { totalCents: true } }),
    db.deliveryJob.findMany({
      where: { status: "FAILED", order: { storeId: store.id } },
      take: 4,
      orderBy: { createdAt: "desc" },
      include: { server: true, order: { include: { player: true } } },
    }),
  ]);

  const count = (...s: string[]) => byStatus.filter((b) => s.includes(b.status)).reduce((n, b) => n + b._count, 0);
  const jobCount = (...s: string[]) => jobs.filter((j) => s.includes(j.status)).reduce((n, j) => n + j._count, 0);
  const revenue = byStatus
    .filter((b) => b.gateway !== "WALLET" && (PAID as readonly string[]).includes(b.status))
    .reduce((sum, b) => sum + (b._sum.totalCents ?? 0), 0);
  const money = (c: number) => formatPrice(c, store.currency);
  const payments = Object.entries(GATEWAYS)
    .map(([g, label]) => ({ label, n: byStatus.filter((b) => b.gateway === g && (PAID as readonly string[]).includes(b.status)).reduce((n, b) => n + b._count, 0) }))
    .filter((p) => p.n > 0)
    .map((p): [string, string] => [p.label, String(p.n)]);

  const figures = [
    { label: "Commandes payées", value: String(count(...PAID)), hint: `${count("PENDING")} en attente` },
    { label: "Livraisons en attente", value: String(jobCount("QUEUED", "IN_PROGRESS")), hint: `${jobCount("FAILED")} en échec` },
    { label: "Litiges", value: String(count("DISPUTED")), hint: `${count("REFUNDED")} remboursement(s)` },
  ];

  return (
    <>
      <PageTitle title="Vue d'ensemble" sub={store.name}>
        <a href="/api/admin/export/orders" download className={btn()}>Exporter en CSV</a>
      </PageTitle>

      <section className="grid overflow-hidden rounded-lg border border-line bg-panel lg:grid-cols-[2fr_3fr]">
        <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
          <p className="text-sm text-dim">Revenu total</p>
          <p className="mt-1 break-words font-mono text-4xl font-semibold">{money(revenue)}</p>
          <p className="mt-2 text-sm text-dim">
            <span className="font-mono text-ink">{money(todaySum._sum.totalCents ?? 0)}</span> aujourd'hui ·{" "}
            <span className="font-mono text-ink">{money(weekSum._sum.totalCents ?? 0)}</span> sur 7 jours
          </p>
        </div>
        <dl className="grid sm:grid-cols-3">
          {figures.map((f) => (
            <div key={f.label} className="border-t border-line p-5 first:border-0 sm:border-l sm:border-t-0 sm:first:border-0">
              <dt className="text-sm text-dim">{f.label}</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold">{f.value}</dd>
              <dd className="text-xs text-dim">{f.hint}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Panel title="Dernières commandes" aside={<Link href="/admin/orders" className="text-sm text-accent hover:underline">Tout voir</Link>}>
        {orders.length === 0 ? <Empty title="Aucune commande">Les achats de vos joueurs apparaîtront ici.</Empty> : <OrdersTable orders={orders} />}
      </Panel>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel title="Livraisons à relancer">
          {failedJobs.length === 0 ? (
            <p className="p-4 text-sm text-dim">Aucune livraison en échec.</p>
          ) : (
            <ul className="divide-y divide-line">
              {failedJobs.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{j.order.player.username}</p>
                    <p className="break-words text-xs text-dim">{j.server.name}</p>
                  </div>
                  <ActionButton path={`jobs/${j.id}/retry`} method="POST">Relancer</ActionButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Commandes par moyen de paiement">
          {payments.length === 0 ? <p className="p-4 text-sm text-dim">Aucun paiement encaissé.</p> : <Rows rows={payments} />}
        </Panel>
      </div>
    </>
  );
}
