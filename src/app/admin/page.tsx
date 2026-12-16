import { StoreSetup } from "@/components/admin/store-setup";
import { RetryButton } from "@/components/admin/retry-button";
import { CryptoConfirmForm, WalletRefundButton } from "@/components/admin/order-actions";
import { STATUS_STYLE, card, sectionTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/admin-auth";
import { getAdminStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { formatPrice } from "@/components/shop/format";

function Badge({ status }: { status: string }) {
  return <span className={`rounded-sm px-2 py-0.5 font-mono text-xs ${STATUS_STYLE[status] ?? "bg-muted"}`}>{status}</span>;
}

const fmt = (d: Date | null) => (d ? d.toLocaleString("fr-FR") : "—");

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [orders, byStatus, failedJobs] = await Promise.all([
    db.order.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { player: true, items: true, jobs: { include: { server: true }, orderBy: { createdAt: "asc" } } },
    }),
    db.order.groupBy({ by: ["status", "gateway"], where: { storeId: store.id }, _count: true, _sum: { totalCents: true } }),
    db.deliveryJob.count({ where: { status: "FAILED", order: { storeId: store.id } } }),
  ]);

  const count = (s: string) => byStatus.filter((b) => b.status === s).reduce((n, b) => n + b._count, 0);
  const revenue = byStatus
    // Les achats au wallet sont exclus : l'argent a déjà été compté à la recharge.
    .filter((b) => b.gateway !== "WALLET" && ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"].includes(b.status))
    .reduce((sum, b) => sum + (b._sum.totalCents ?? 0), 0);

  const stats = [
    { label: "Chiffre d'affaires", value: formatPrice(revenue, store.currency) },
    { label: "Commandes payées", value: String(count("PAID") + count("DELIVERED") + count("PARTIALLY_DELIVERED")) },
    { label: "En attente", value: String(count("PENDING")) },
    { label: "Litiges", value: String(count("DISPUTED")) },
    { label: "Livraisons en échec", value: String(failedJobs), alert: failedJobs > 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-secondary">{store.slug}</p>
        <h1 className="font-heading text-3xl font-bold text-accent">{store.name}</h1>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className={`${card} ${s.alert ? "border-destructive" : ""}`}>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className={`mt-1 font-mono text-xl font-semibold ${s.alert ? "text-destructive" : ""}`}>{s.value}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className={sectionTitle}>Dernières commandes</h2>
        {orders.length === 0 ? (
          <p className="rounded-md bg-muted px-4 py-6 text-center text-sm text-muted-foreground">Aucune commande pour le moment.</p>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <details key={o.id} className="rounded-lg border border-border bg-card">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <span className="flex items-center gap-3">
                    <Badge status={o.status} />
                    <span className="font-heading font-semibold">{o.player.username}</span>
                    <span className="font-mono text-xs text-muted-foreground">{o.id}</span>
                  </span>
                  <span className="flex items-center gap-4 text-sm">
                    <span className="text-xs text-muted-foreground">{fmt(o.createdAt)}</span>
                    <span className="font-mono font-semibold">{formatPrice(o.totalCents, o.currency)}</span>
                  </span>
                </summary>
                <div className="space-y-4 border-t border-border px-5 py-4 text-sm">
                  <p className="font-mono text-xs text-muted-foreground">
                    {o.player.steamId64 ?? o.player.license ?? o.player.uuid} · {o.gateway} · {o.ipAddress ?? "IP inconnue"}
                    {o.customerEmail && ` · ${o.customerEmail}`}
                  </p>
                  <p>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                  {o.gateway === "WALLET" && ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"].includes(o.status) && <WalletRefundButton orderId={o.id} />}
                  {o.gateway === "CRYPTO" && o.status === "PENDING" && <CryptoConfirmForm orderId={o.id} />}
                  {o.jobs.length === 0 ? (
                    <p className="text-muted-foreground">Aucun job de livraison.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-muted-foreground">
                          <tr><th className="py-1 pr-3">Statut</th><th className="pr-3">Serveur</th><th className="pr-3">Commande</th><th className="pr-3">Tent.</th><th className="pr-3">Livré</th><th className="pr-3">Log</th><th /></tr>
                        </thead>
                        <tbody className="divide-y divide-border align-top">
                          {o.jobs.map((j) => (
                            <tr key={j.id}>
                              <td className="py-2 pr-3"><Badge status={j.status} /></td>
                              <td className="pr-3">{j.server.name}</td>
                              <td className="pr-3 font-mono">{j.trigger} · {j.command}</td>
                              <td className="pr-3 font-mono">{j.attempts}</td>
                              <td className="pr-3">{fmt(j.deliveredAt)}</td>
                              <td className="max-w-xs whitespace-pre-wrap break-words pr-3 font-mono">{j.executionLog ?? "—"}</td>
                              <td className="text-right">{j.status === "FAILED" && <RetryButton jobId={j.id} />}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
