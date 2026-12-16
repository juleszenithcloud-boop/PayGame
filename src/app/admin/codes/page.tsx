import { ActionButton } from "@/components/admin/actions";
import { CouponForm, CreatorForm, StoreSetup } from "@/components/admin/forms";
import { formatPrice } from "@/components/shop/format";
import { Dot, Empty, PageTitle, Panel, Table, Td, Th, btn } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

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
  const total = (id: string, status: "EARNED" | "REVERSED") => commissions.find((c) => c.creatorCodeId === id && c.status === status);
  const money = (c: number) => formatPrice(c, store.currency);
  const state = (on: boolean) => <Dot tone={on ? "text-ok" : "text-dim"}>{on ? "Actif" : "Inactif"}</Dot>;
  const toggle = (path: string, active: boolean) => (
    <ActionButton path={path} method="PATCH" body={{ active: !active }}>{active ? "Désactiver" : "Activer"}</ActionButton>
  );

  return (
    <>
      <PageTitle title="Codes promo et créateurs">
        <a href="/api/admin/export/commissions" download className={btn()}>Commissions (CSV)</a>
      </PageTitle>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel title="Codes promo">
          <CouponForm />
          <ul className="divide-y divide-line border-t border-line">
            {coupons.length === 0 && <li className="p-4 text-sm text-dim">Aucun code promo.</li>}
            {coupons.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-semibold">{c.code}</p>
                  <p className="text-xs text-dim">
                    {c.percentOff ? `-${c.percentOff} %` : `-${money(c.amountOffCents ?? 0)}`} · {c.usedCount}{c.maxUses ? `/${c.maxUses}` : ""} utilisation(s)
                    {c.expiresAt && ` · expire le ${c.expiresAt.toLocaleDateString("fr-FR")}`}
                  </p>
                  {state(c.active)}
                </div>
                {toggle(`coupons/${c.id}`, c.active)}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Codes créateur">
          <CreatorForm />
          <ul className="divide-y divide-line border-t border-line">
            {creators.length === 0 && <li className="p-4 text-sm text-dim">Aucun code créateur.</li>}
            {creators.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-semibold">{c.code}</p>
                  <p className="text-xs text-dim">{c.commissionPercent.toString()} % · {c._count.orders} commande(s) · ventes {money(total(c.id, "EARNED")?._sum.baseCents ?? 0)}</p>
                  <p className="text-xs">
                    Dû <span className="font-mono">{money(total(c.id, "EARNED")?._sum.amountCents ?? 0)}</span>
                    <span className="text-dim"> · annulé {money(total(c.id, "REVERSED")?._sum.amountCents ?? 0)}</span>
                  </p>
                  {state(c.active)}
                </div>
                {toggle(`creator-codes/${c.id}`, c.active)}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Dernières commissions">
        {recent.length === 0 ? (
          <Empty title="Aucune commission" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Créateur</Th>
                <Th className="hidden sm:table-cell">Date</Th>
                <Th>État</Th>
                <Th className="text-right">Montant</Th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <p className="font-mono font-semibold">{r.creatorCode.code}</p>
                    <p className="break-all font-mono text-xs text-dim">{r.orderId}</p>
                  </Td>
                  <Td className="hidden font-mono text-[13px] sm:table-cell">{r.createdAt.toLocaleDateString("fr-FR")}</Td>
                  <Td><Dot tone={r.status === "REVERSED" ? "text-dim" : "text-ok"}>{r.status === "REVERSED" ? "Annulée" : "Acquise"}</Dot></Td>
                  <Td className="whitespace-nowrap text-right font-mono">{formatPrice(r.amountCents, r.currency)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
