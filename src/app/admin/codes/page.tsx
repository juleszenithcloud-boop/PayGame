import { CouponForm, CreatorCodeForm } from "@/components/admin/code-forms";
import { StoreSetup } from "@/components/admin/store-setup";
import { ToggleButton } from "@/components/admin/toggle-button";
import { btnGhost, card, sectionTitle } from "@/components/admin/ui";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/components/shop/format";

export default async function AdminCodesPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [coupons, creators, commissions, recent] = await Promise.all([
    db.coupon.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" } }),
    db.creatorCode.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { orders: true } } } }),
    db.creatorCommission.groupBy({ by: ["creatorCodeId", "status"], where: { creatorCode: { storeId: store.id } }, _sum: { amountCents: true, baseCents: true }, _count: true }),
    db.creatorCommission.findMany({ where: { creatorCode: { storeId: store.id } }, orderBy: { createdAt: "desc" }, take: 30, include: { creatorCode: true } }),
  ]);
  const total = (codeId: string, status: "EARNED" | "REVERSED") => commissions.find((c) => c.creatorCodeId === codeId && c.status === status);

  const row = "flex flex-wrap items-center justify-between gap-3 px-5 py-3";

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section className="space-y-4">
        <h1 className={sectionTitle}>Codes promo</h1>
        <div className={card}><CouponForm /></div>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {coupons.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun code promo.</li>}
          {coupons.map((c) => (
            <li key={c.id} className={row}>
              <div>
                <p className={`font-mono font-semibold ${c.active ? "" : "text-muted-foreground line-through"}`}>{c.code}</p>
                <p className="text-xs text-muted-foreground">
                  {c.percentOff ? `-${c.percentOff}%` : formatPrice(c.amountOffCents ?? 0, store.currency)} · {c.usedCount}
                  {c.maxUses ? `/${c.maxUses}` : ""} utilisation(s){c.expiresAt && ` · expire ${c.expiresAt.toLocaleDateString("fr-FR")}`}
                </p>
              </div>
              <ToggleButton endpoint={`coupons/${c.id}`} active={c.active} />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className={sectionTitle}>Codes créateur</h2>
        <div className={card}><CreatorCodeForm /></div>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {creators.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun code créateur.</li>}
          {creators.map((c) => (
            <li key={c.id} className={row}>
              <div>
                <p className={`font-mono font-semibold ${c.active ? "" : "text-muted-foreground line-through"}`}>{c.code}</p>
                <p className="text-xs text-muted-foreground">Commission {c.commissionPercent.toString()}% · {c._count.orders} commande(s)</p>
                <p className="font-mono text-xs">
                  <span className="font-semibold text-primary">dû {formatPrice(total(c.id, "EARNED")?._sum.amountCents ?? 0, store.currency)}</span>
                  {" · "}ventes {formatPrice(total(c.id, "EARNED")?._sum.baseCents ?? 0, store.currency)}
                  {" · "}annulé {formatPrice(total(c.id, "REVERSED")?._sum.amountCents ?? 0, store.currency)}
                </p>
              </div>
              <ToggleButton endpoint={`creator-codes/${c.id}`} active={c.active} />
            </li>
          ))}
        </ul>
      </section>

      <section className="lg:col-span-2">
        <h2 className={sectionTitle}>Dernières commissions</h2>
        <a href="/api/admin/export/commissions" className={`${btnGhost} mb-3 inline-block`} download>Export CSV</a>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {recent.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucune commission enregistrée.</li>}
          {recent.map((r) => (
            <li key={r.id} className={row}>
              <p className="text-sm">
                <span className="font-mono font-semibold">{r.creatorCode.code}</span>{" "}
                <span className="font-mono text-xs text-muted-foreground">{r.orderId} · {r.createdAt.toLocaleDateString("fr-FR")}</span>
              </p>
              <p className={`font-mono text-sm ${r.status === "REVERSED" ? "text-muted-foreground line-through" : "text-primary"}`}>
                {formatPrice(r.amountCents, r.currency)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
