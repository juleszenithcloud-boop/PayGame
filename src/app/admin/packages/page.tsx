import { CategoryForm } from "@/components/admin/category-form";
import { CommandManager } from "@/components/admin/command-manager";
import { EMPTY_PACKAGE, PackageForm, type PackageFormValues } from "@/components/admin/package-form";
import { StoreSetup } from "@/components/admin/store-setup";
import { card, sectionTitle } from "@/components/admin/ui";
import { formatPrice } from "@/components/shop/format";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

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
    <div className="space-y-10">
      <section>
        <h1 className={sectionTitle}>Catégories</h1>
        <p className="mb-3 text-sm text-muted-foreground">{categories.length ? categories.map((c) => c.name).join(" · ") : "Aucune catégorie."}</p>
        <CategoryForm />
      </section>

      <section>
        <h2 className={sectionTitle}>Nouveau pack</h2>
        <div className={card}>
          <PackageForm initial={EMPTY_PACKAGE} categories={categories} servers={servers} />
        </div>
      </section>

      <section>
        <h2 className={sectionTitle}>Packs ({packages.length})</h2>
        <div className="space-y-3">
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
            return (
              <details key={p.id} className="rounded-lg border border-border bg-card">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <span className="font-heading font-semibold text-accent">
                    {p.name} {!p.active && <span className="font-body text-xs font-normal text-destructive">(masqué)</span>}
                  </span>
                  <span className="font-mono text-sm">
                    {formatPrice(p.priceCents, p.currency)} · {p.category?.name ?? "Sans catégorie"} · {p.commands.length} cmd
                  </span>
                </summary>
                <div className="space-y-6 border-t border-border px-5 py-5">
                  <PackageForm initial={values} categories={categories} servers={servers} />
                  <div className="border-t border-border pt-5">
                    <CommandManager
                      packageId={p.id}
                      commands={p.commands.map((c) => ({ id: c.id, trigger: c.trigger, command: c.command, requireOnline: c.requireOnline }))}
                    />
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
