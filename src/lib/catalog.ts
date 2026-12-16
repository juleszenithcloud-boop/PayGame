import { db } from "./db";
import { availableGateways } from "./providers";
import type { CatalogStore } from "@/components/shop/types";

/** Charge une boutique par slug ou par identifiant, avec ses packs actifs. */
export async function getCatalog(ref: string): Promise<CatalogStore | null> {
  const store = await db.store.findFirst({
    where: { OR: [{ slug: ref }, { id: ref }] },
    include: {
      packages: {
        where: { active: true },
        include: { category: true },
        orderBy: [{ category: { position: "asc" } }, { priceCents: "asc" }],
      },
    },
  });
  if (!store) return null;

  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    currency: store.currency,
    gateways: availableGateways(store.enabledGateways),
    packages: store.packages.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      type: p.type,
      priceCents: p.priceCents,
      currency: p.currency,
      billingInterval: p.billingInterval,
      billingIntervalCount: p.billingIntervalCount,
      categoryName: p.category?.name ?? "Autres",
    })),
  };
}
