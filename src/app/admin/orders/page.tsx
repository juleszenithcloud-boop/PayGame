import Link from "next/link";
import { Download, Filter, Receipt, Search } from "lucide-react";
import { ORDER_INCLUDE, OrdersTable } from "@/components/admin/orders-table";
import { StoreSetup } from "@/components/admin/store-setup";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { ORDER_STATUSES, orderWhere } from "@/lib/admin-orders";
import { db } from "@/lib/db";

const LABELS = { PENDING: "En attente", PAID: "Payée", DELIVERED: "Livrée", PARTIALLY_DELIVERED: "Partielle", REFUNDED: "Remboursée", DISPUTED: "Litige" };

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdminPage();
  const filters = await searchParams;
  const filtered = !!(filters.status || filters.q);
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const orders = await db.order.findMany({ where: orderWhere(store.id, filters), orderBy: { createdAt: "desc" }, take: 50, include: ORDER_INCLUDE });
  const exportUrl = `/api/admin/export/orders?${new URLSearchParams({ q: filters.q ?? "", status: filters.status ?? "" })}`;

  return (
    <>
      <PageHeader title="Commandes" description={`${orders.length}${orders.length === 50 ? "+" : ""} commande(s)${filtered ? " correspondant au filtre" : ""}.`}>
        <Button variant="outline" asChild>
          <a href={exportUrl} download><Download /> Export CSV</a>
        </Button>
      </PageHeader>

      <Card className="overflow-hidden">
        <form method="get" className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <div className="min-w-56 flex-1">
            <Label htmlFor="q">Recherche</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden />
              <Input id="q" name="q" defaultValue={filters.q} placeholder="Pseudo, SteamID64, licence, UUID ou n° de commande" className="pl-9" />
            </div>
          </div>
          <div className="w-44">
            <Label htmlFor="status">Statut</Label>
            <Select id="status" name="status" defaultValue={filters.status ?? ""}>
              <option value="">Tous les statuts</option>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{LABELS[s]}</option>)}
            </Select>
          </div>
          <Button type="submit"><Filter /> Filtrer</Button>
          {filtered && <Button variant="ghost" asChild><Link href="/admin/orders">Réinitialiser</Link></Button>}
        </form>
        {orders.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={filtered ? "Aucun résultat" : "Aucune commande"}
            description={filtered ? "Modifiez la recherche ou le statut." : "Les achats de vos joueurs apparaîtront ici."}
          />
        ) : (
          <OrdersTable orders={orders} />
        )}
      </Card>
    </>
  );
}
