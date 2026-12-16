import { v1 } from "@/lib/api-v1";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = v1(async (_req, store) => {
  const packages = await db.package.findMany({
    where: { storeId: store.id, active: true },
    include: { category: true },
    orderBy: { priceCents: "asc" },
  });
  return {
    packages: packages.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      type: p.type,
      priceCents: p.priceCents,
      currency: p.currency,
      category: p.category?.name ?? null,
      billingInterval: p.billingInterval,
      billingIntervalCount: p.billingIntervalCount,
    })),
  };
});
