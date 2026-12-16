import { Package, Pencil, Plus, Tags } from "lucide-react";
import { CategoryForm } from "@/components/admin/category-form";
import { CommandManager } from "@/components/admin/command-manager";
import { EMPTY_PACKAGE, PackageForm, type PackageFormValues } from "@/components/admin/package-form";
import { StoreSetup } from "@/components/admin/store-setup";
import { formatPrice } from "@/components/shop/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { Separator } from "@/components/ui/separator";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const TYPE = { ONE_TIME: ["Achat unique", "default"], SUBSCRIPTION: ["Abonnement", "warning"], WALLET_TOPUP: ["Recharge", "plum"] } as const;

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

  const newPack = (
    <Dialog>
      <DialogTrigger asChild>
        <Button><Plus /> Nouveau pack</Button>
      </DialogTrigger>
      <SheetContent title="Nouveau pack">
        <div className="space-y-4 p-6">
          <p className="font-heading text-xl font-bold text-accent">Nouveau pack</p>
          <PackageForm initial={EMPTY_PACKAGE} categories={categories} servers={servers} />
        </div>
      </SheetContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader title="Catalogue & Packs" description={`${packages.length} pack(s) dans la boutique.`}>
        {newPack}
      </PageHeader>

      <Card>
        <CardHeader><CardTitle><Tags /> Catégories</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {categories.length === 0 && <span className="text-sm text-muted-foreground">Aucune catégorie.</span>}
            {categories.map((c) => <Badge key={c.id} variant="plum">{c.name}</Badge>)}
          </div>
          <CategoryForm />
        </CardContent>
      </Card>

      {packages.length === 0 ? (
        <Card>
          <EmptyState icon={Package} title="Aucun pack" description="Créez un pack, puis ajoutez les commandes à exécuter en jeu après l'achat.">
            {newPack}
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {packages.map((p) => {
            const values: PackageFormValues = {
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
            const [type, variant] = TYPE[p.type];
            return (
              <Card key={p.id} className="flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={variant}>{type}</Badge>
                  {!p.active && <Badge variant="danger">Masqué</Badge>}
                </div>
                <div className="flex-1">
                  <p className="font-heading text-lg font-bold text-accent">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{p.category?.name ?? "Sans catégorie"} · {p.commands.length} commande(s)</p>
                </div>
                <div className="flex items-end justify-between gap-3">
                  <p className="font-mono text-xl font-semibold text-accent">{formatPrice(p.priceCents, p.currency)}</p>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm"><Pencil /> Modifier</Button>
                    </DialogTrigger>
                    <SheetContent title={`Modifier ${p.name}`}>
                      <div className="space-y-5 p-6">
                        <p className="pr-8 font-heading text-xl font-bold text-accent">{p.name}</p>
                        <PackageForm initial={values} categories={categories} servers={servers} />
                        <Separator />
                        <CommandManager
                          packageId={p.id}
                          commands={p.commands.map((c) => ({ id: c.id, trigger: c.trigger, command: c.command, requireOnline: c.requireOnline }))}
                        />
                      </div>
                    </SheetContent>
                  </Dialog>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
