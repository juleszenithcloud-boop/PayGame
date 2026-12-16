import { StoreSetup } from "@/components/admin/forms";
import { CategoryForm, Commands, PackageForm, type PackageValues } from "@/components/admin/package-editor";
import { formatPrice } from "@/components/shop/format";
import { Drawer } from "@/components/ui/drawer";
import { Dot, Empty, PageTitle, Panel, Table, Td, Th } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const TYPE = { ONE_TIME: "Achat unique", SUBSCRIPTION: "Abonnement", WALLET_TOPUP: "Recharge" };

const EMPTY: PackageValues = {
  name: "",
  description: "",
  categoryId: "",
  type: "ONE_TIME",
  priceEuros: "",
  billingInterval: "MONTH",
  billingIntervalCount: "1",
  walletCreditEuros: "",
  active: true,
  serverIds: [],
};

export default async function AdminPackagesPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [categories, servers, packages] = await Promise.all([
    db.category.findMany({ where: { storeId: store.id }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
    db.gameServer.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.package.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "asc" },
      include: { commands: { orderBy: { position: "asc" } }, servers: true, category: true },
    }),
  ]);

  return (
    <>
      <PageTitle title="Packs" sub={`${packages.length} pack(s)`}>
        <Drawer title="Nouveau pack" trigger="Nouveau pack" variant="solid" size="md">
          <PackageForm initial={EMPTY} categories={categories} servers={servers} />
        </Drawer>
      </PageTitle>

      <Panel>
        {packages.length === 0 ? (
          <Empty title="Aucun pack">Créez un pack, puis ajoutez les commandes à exécuter après l'achat.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Pack</Th>
                <Th className="hidden sm:table-cell">Visibilité</Th>
                <Th className="text-right">Prix</Th>
                <Th><span className="sr-only">Modifier</span></Th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => {
                const values: PackageValues = {
                  id: p.id,
                  name: p.name,
                  description: p.description ?? "",
                  categoryId: p.categoryId ?? "",
                  type: p.type,
                  priceEuros: (p.priceCents / 100).toFixed(2),
                  billingInterval: p.billingInterval ?? "MONTH",
                  billingIntervalCount: String(p.billingIntervalCount),
                  walletCreditEuros: p.walletCreditCents ? (p.walletCreditCents / 100).toFixed(2) : "",
                  active: p.active,
                  serverIds: p.servers.map((s) => s.serverId),
                };
                return (
                  <tr key={p.id}>
                    <Td>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-[13px] text-dim">{TYPE[p.type]} · {p.category?.name ?? "Sans catégorie"} · {p.commands.length} commande(s)</p>
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <Dot tone={p.active ? "text-ok" : "text-dim"}>{p.active ? "Visible" : "Masqué"}</Dot>
                    </Td>
                    <Td className="whitespace-nowrap text-right font-mono font-semibold">{formatPrice(p.priceCents, p.currency)}</Td>
                    <Td className="w-px">
                      <Drawer title={p.name} trigger={<>Modifier<span className="sr-only"> {p.name}</span></>}>
                        <div className="space-y-6">
                          <PackageForm initial={values} categories={categories} servers={servers} />
                          <Commands packageId={p.id} commands={p.commands.map((c) => ({ id: c.id, trigger: c.trigger, command: c.command, requireOnline: c.requireOnline }))} />
                        </div>
                      </Drawer>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>

      <Panel title="Catégories">
        <div className="space-y-3 p-4">
          <p className="text-sm text-dim">{categories.map((c) => c.name).join(" · ") || "Aucune catégorie."}</p>
          <CategoryForm />
        </div>
      </Panel>
    </>
  );
}
