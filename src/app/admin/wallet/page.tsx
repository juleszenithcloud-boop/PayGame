import { StoreSetup } from "@/components/admin/forms";
import { formatPrice } from "@/components/shop/format";
import { Empty, Metrics, PageTitle, Panel, Table, Td, Th, cx } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const TYPES = { TOPUP: "Recharge", TOPUP_REVERSAL: "Recharge annulée", PURCHASE: "Achat", REFUND: "Remboursement" };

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
    <>
      <PageTitle title="Wallet des joueurs" />
      <Metrics items={[{ label: "Solde total détenu", value: money(total._sum.walletBalance ?? 0) }, { label: "Joueurs avec un solde", value: String(players.length) }]} />
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel title="Soldes">
          {players.length === 0 ? (
            <Empty title="Aucun solde">Les soldes apparaissent après une recharge.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {players.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{p.username}</p>
                    <p className="break-all font-mono text-xs text-dim">{p.steamId64 ?? p.license ?? p.uuid}</p>
                  </div>
                  <span className={cx("whitespace-nowrap font-mono text-sm font-semibold", p.walletBalance < 0 && "text-bad")}>{money(p.walletBalance)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Mouvements">
          {movements.length === 0 ? (
            <Empty title="Aucun mouvement" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Joueur</Th>
                  <Th className="text-right">Montant</Th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <Td>
                      <p className="font-medium">{m.player.username}</p>
                      <p className="text-xs text-dim">{TYPES[m.type]} · {m.createdAt.toLocaleString("fr-FR")}</p>
                    </Td>
                    <Td className={cx("whitespace-nowrap text-right font-mono", m.amountCents < 0 ? "text-bad" : "text-ok")}>{money(m.amountCents)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Panel>
      </div>
    </>
  );
}
