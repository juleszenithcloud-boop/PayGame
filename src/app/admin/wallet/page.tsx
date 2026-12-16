import { StoreSetup } from "@/components/admin/store-setup";
import { card, sectionTitle } from "@/components/admin/ui";
import { formatPrice } from "@/components/shop/format";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const TYPES = { TOPUP: "Recharge", TOPUP_REVERSAL: "Recharge annulée", PURCHASE: "Achat", REFUND: "Remboursement" } as const;

export default async function AdminWalletPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [players, total, movements] = await Promise.all([
    db.player.findMany({ where: { storeId: store.id, walletBalance: { not: 0 } }, orderBy: { walletBalance: "desc" }, take: 50 }),
    db.player.aggregate({ where: { storeId: store.id }, _sum: { walletBalance: true } }),
    db.walletTransaction.findMany({ where: { player: { storeId: store.id } }, orderBy: { createdAt: "desc" }, take: 50, include: { player: true } }),
  ]);
  const money = (c: number) => formatPrice(c, store.currency);

  return (
    <div className="space-y-8">
      <div className={`${card} w-fit`}>
        <p className="text-xs text-muted-foreground">Solde total détenu par les joueurs</p>
        <p className="font-mono text-2xl font-semibold text-primary">{money(total._sum.walletBalance ?? 0)}</p>
      </div>
      <section>
        <h1 className={sectionTitle}>Soldes joueurs</h1>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {players.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun solde.</li>}
          {players.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 px-5 py-3 text-sm">
              <span>
                <span className="font-heading font-semibold">{p.username}</span>{" "}
                <span className="font-mono text-xs text-muted-foreground">{p.steamId64 ?? p.license ?? p.uuid}</span>
              </span>
              <span className={`font-mono font-semibold ${p.walletBalance < 0 ? "text-destructive" : ""}`}>{money(p.walletBalance)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className={sectionTitle}>Derniers mouvements</h2>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {movements.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun mouvement.</li>}
          {movements.map((m) => (
            <li key={m.id} className="flex flex-wrap justify-between gap-3 px-5 py-3 text-sm">
              <span>
                {TYPES[m.type]} · <span className="font-semibold">{m.player.username}</span>{" "}
                <span className="font-mono text-xs text-muted-foreground">{m.orderId}</span>
              </span>
              <span className="flex gap-4">
                <span className="text-xs text-muted-foreground">{m.createdAt.toLocaleString("fr-FR")}</span>
                <span className={`font-mono font-semibold ${m.amountCents < 0 ? "text-destructive" : "text-primary"}`}>{money(m.amountCents)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
