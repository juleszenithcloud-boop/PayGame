import Link from "next/link";
import { AlertTriangle, ArrowRight, BadgeCheck, Download, Euro, Receipt, Truck } from "lucide-react";
import { ActivityPanel } from "@/components/admin/activity-panel";
import { ORDER_INCLUDE, OrdersTable } from "@/components/admin/orders-table";
import { StoreSetup } from "@/components/admin/store-setup";
import { formatPrice } from "@/components/shop/format";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/page";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const PAID = ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"] as const;

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const since = new Date(Date.now() - 7 * 86_400_000);
  const fortnight = new Date();
  fortnight.setHours(0, 0, 0, 0);
  fortnight.setDate(fortnight.getDate() - 13);
  const [orders, byStatus, jobs, week, recentPaid, failedJobs] = await Promise.all([
    db.order.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, take: 12, include: ORDER_INCLUDE }),
    db.order.groupBy({ by: ["status", "gateway"], where: { storeId: store.id }, _count: true, _sum: { totalCents: true } }),
    db.deliveryJob.groupBy({ by: ["status"], where: { order: { storeId: store.id } }, _count: true }),
    // Les achats au wallet sont exclus : l'argent a déjà été compté à la recharge.
    db.order.aggregate({
      where: { storeId: store.id, status: { in: [...PAID] }, gateway: { not: "WALLET" }, createdAt: { gte: since } },
      _sum: { totalCents: true },
      _count: true,
    }),
    db.order.findMany({
      where: { storeId: store.id, status: { in: [...PAID] }, gateway: { not: "WALLET" }, createdAt: { gte: fortnight } },
      select: { createdAt: true, totalCents: true },
    }),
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
  const failed = jobCount("FAILED");
  const disputed = count("DISPUTED");

  const dayLabel = (d: Date) => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(fortnight);
    date.setDate(date.getDate() + i);
    const label = dayLabel(date);
    return { label, cents: recentPaid.filter((o) => dayLabel(o.createdAt) === label).reduce((n, o) => n + o.totalCents, 0) };
  });
  const payments = (
    [["STRIPE", "Carte (Stripe)", "bg-primary"], ["PAYPAL", "PayPal", "bg-secondary"], ["CRYPTO", "Crypto", "bg-accent"], ["WALLET", "Wallet", "bg-emerald-600"]] as const
  )
    .map(([g, label, color]) => ({ label, color, value: byStatus.filter((b) => b.gateway === g && (PAID as readonly string[]).includes(b.status)).reduce((n, b) => n + b._count, 0) }))
    .filter((s) => s.value > 0);
  const deliveries = [
    { label: "Livrées", color: "bg-emerald-600", value: jobCount("DELIVERED") },
    { label: "En attente", color: "bg-secondary", value: jobCount("QUEUED", "IN_PROGRESS") },
    { label: "En échec", color: "bg-red-600", value: failed },
  ];

  return (
    <>
      <PageHeader title="Vue d'ensemble" description={`L'activité de ${store.name} en un coup d'œil.`}>
        <Button variant="outline" asChild>
          <a href="/api/admin/export/orders" download><Download /> Exporter</a>
        </Button>
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={Euro} label="Revenu total" value={formatPrice(revenue, store.currency)} hint={`+${formatPrice(week._sum.totalCents ?? 0, store.currency)} sur 7 jours`} />
        <StatCard icon={BadgeCheck} tone="success" label="Commandes payées" value={String(count(...PAID))} hint={`${week._count} sur 7 jours · ${count("PENDING")} en attente`} />
        <StatCard icon={Truck} tone="warning" label="Livraisons en attente" value={String(jobCount("QUEUED", "IN_PROGRESS"))} hint={failed ? `${failed} en échec, à relancer` : "Aucun échec"} />
        <StatCard icon={AlertTriangle} tone="plum" label="Litiges" value={String(disputed)} hint={`${count("REFUNDED")} remboursement(s)`} />
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        <Card className="min-w-0 overflow-hidden xl:col-span-8">
          <CardHeader className="flex-row items-center justify-between pb-4">
            <CardTitle><Receipt /> Dernières commandes</CardTitle>
            <Button variant="link" size="sm" asChild>
              <Link href="/admin/orders">Tout voir <ArrowRight /></Link>
            </Button>
          </CardHeader>
          {orders.length === 0 ? (
            <EmptyState icon={Receipt} title="Aucune commande" description="Les achats de vos joueurs apparaîtront ici dès le premier paiement." />
          ) : (
            <OrdersTable orders={orders} />
          )}
        </Card>
        <ActivityPanel
          days={days}
          currency={store.currency}
          payments={payments}
          deliveries={deliveries}
          failedTotal={failed}
          failed={failedJobs.map((j) => ({ id: j.id, player: j.order.player.username, server: j.server.name }))}
        />
      </div>
    </>
  );
}
