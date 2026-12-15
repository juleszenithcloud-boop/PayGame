import { CouponForm, CreatorCodeForm } from "@/components/admin/code-forms";
import { StoreSetup } from "@/components/admin/store-setup";
import { ToggleButton } from "@/components/admin/toggle-button";
import { card, sectionTitle } from "@/components/admin/ui";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/components/shop/format";

export default async function AdminCodesPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [coupons, creators] = await Promise.all([
    db.coupon.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" } }),
    db.creatorCode.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { orders: true } } } }),
  ]);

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
              </div>
              <ToggleButton endpoint={`creator-codes/${c.id}`} active={c.active} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
