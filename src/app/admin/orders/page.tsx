import Link from "next/link";
import { StoreSetup } from "@/components/admin/forms";
import { ORDER_INCLUDE, OrdersTable } from "@/components/admin/orders-table";
import { Button, Empty, Field, Input, PageTitle, Panel, Select, btn } from "@/components/ui/kit";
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
      <PageTitle title="Commandes" sub={`${orders.length}${orders.length === 50 ? "+" : ""} résultat(s)`}>
        <a href={exportUrl} download className={btn()}>Exporter en CSV</a>
      </PageTitle>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <Field label="Joueur, identifiant ou n° de commande" className="flex-1 basis-64">
          <Input name="q" defaultValue={filters.q} />
        </Field>
        <Field label="Statut" className="basis-44">
          <Select name="status" defaultValue={filters.status ?? ""}>
            <option value="">Tous</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{LABELS[s]}</option>)}
          </Select>
        </Field>
        <Button type="submit" variant="solid">Filtrer</Button>
        {filtered && <Link href="/admin/orders" className={btn()}>Réinitialiser</Link>}
      </form>
      <Panel>
        {orders.length === 0 ? <Empty title={filtered ? "Aucun résultat" : "Aucune commande"} /> : <OrdersTable orders={orders} />}
      </Panel>
    </>
  );
}
