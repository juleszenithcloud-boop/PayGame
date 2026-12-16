import { admin, requireStore } from "@/lib/admin-api";
import { csvResponse, toCsv } from "@/lib/csv";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = admin(async () => {
  const store = await requireStore();
  const rows = await db.creatorCommission.findMany({
    where: { creatorCode: { storeId: store.id } },
    include: { creatorCode: true },
    orderBy: { createdAt: "desc" },
    take: 10_000,
  });
  return csvResponse(
    "commissions",
    toCsv(
      ["code", "commande", "date", "statut", "assiette", "taux", "commission", "devise"],
      rows.map((r) => [
        r.creatorCode.code, r.orderId, r.createdAt, r.status,
        (r.baseCents / 100).toFixed(2), r.percent.toString(), (r.amountCents / 100).toFixed(2), r.currency,
      ]),
    ),
  );
});
