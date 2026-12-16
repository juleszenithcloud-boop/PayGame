import { ArrowLeftRight, Coins, Users, Wallet } from "lucide-react";
import { StoreSetup } from "@/components/admin/store-setup";
import { formatPrice } from "@/components/shop/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
    <>
      <PageHeader title="Wallet Joueurs" description="Soldes prépayés et historique des mouvements." />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard icon={Coins} tone="warning" label="Solde total détenu" value={money(total._sum.walletBalance ?? 0)} hint="Somme des soldes de tous les joueurs" />
        <StatCard icon={Users} label="Joueurs avec un solde" value={String(players.length)} hint="50 plus gros soldes affichés" />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[2fr_3fr]">
        <Card className="overflow-hidden">
          <CardHeader className="pb-4"><CardTitle><Wallet /> Soldes</CardTitle></CardHeader>
          {players.length === 0 ? (
            <EmptyState icon={Wallet} title="Aucun solde" description="Les soldes apparaissent après une recharge wallet." />
          ) : (
            <Table>
              <TableHeader><tr><TableHead>Joueur</TableHead><TableHead className="text-right">Solde</TableHead></tr></TableHeader>
              <TableBody>
                {players.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-semibold text-accent">{p.username}</p>
                      <p className="break-all font-mono text-[11px] text-muted-foreground">{p.steamId64 ?? p.license ?? p.uuid}</p>
                    </TableCell>
                    <TableCell className={`text-right font-mono font-semibold ${p.walletBalance < 0 ? "text-red-400" : ""}`}>{money(p.walletBalance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader className="pb-4"><CardTitle><ArrowLeftRight /> Derniers mouvements</CardTitle></CardHeader>
          {movements.length === 0 ? (
            <EmptyState icon={ArrowLeftRight} title="Aucun mouvement" description="Recharges, achats et remboursements seront listés ici." />
          ) : (
            <Table>
              <TableHeader><tr><TableHead>Type</TableHead><TableHead>Joueur</TableHead><TableHead className="hidden sm:table-cell">Date</TableHead><TableHead className="text-right">Montant</TableHead></tr></TableHeader>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell><Badge variant={m.amountCents < 0 ? "neutral" : "success"}>{TYPES[m.type]}</Badge></TableCell>
                    <TableCell className="font-semibold">{m.player.username}</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{m.createdAt.toLocaleString("fr-FR")}</TableCell>
                    <TableCell className={`whitespace-nowrap text-right font-mono font-semibold ${m.amountCents < 0 ? "text-red-400" : "text-emerald-400"}`}>{money(m.amountCents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
