import { Download, HandCoins, Percent, Users } from "lucide-react";
import { CouponForm, CreatorCodeForm } from "@/components/admin/code-forms";
import { StoreSetup } from "@/components/admin/store-setup";
import { ToggleButton } from "@/components/admin/toggle-button";
import { formatPrice } from "@/components/shop/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export default async function AdminCodesPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [coupons, creators, commissions, recent] = await Promise.all([
    db.coupon.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" } }),
    db.creatorCode.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { orders: true } } } }),
    db.creatorCommission.groupBy({ by: ["creatorCodeId", "status"], where: { creatorCode: { storeId: store.id } }, _sum: { amountCents: true, baseCents: true }, _count: true }),
    db.creatorCommission.findMany({ where: { creatorCode: { storeId: store.id } }, orderBy: { createdAt: "desc" }, take: 30, include: { creatorCode: true } }),
  ]);
  const total = (codeId: string, status: "EARNED" | "REVERSED") => commissions.find((c) => c.creatorCodeId === codeId && c.status === status);
  const money = (c: number) => formatPrice(c, store.currency);
  const state = (active: boolean) => <Badge variant={active ? "success" : "neutral"}>{active ? "Actif" : "Inactif"}</Badge>;

  return (
    <>
      <PageHeader title="Codes & Créateurs" description="Remises pour vos joueurs et commissions pour vos créateurs.">
        <Button variant="outline" asChild>
          <a href="/api/admin/export/commissions" download><Download /> Commissions CSV</a>
        </Button>
      </PageHeader>

      <Tabs defaultValue="coupons">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="coupons"><Percent /> Promo</TabsTrigger>
          <TabsTrigger value="creators"><Users /> Créateurs</TabsTrigger>
          <TabsTrigger value="commissions"><HandCoins /> Commissions</TabsTrigger>
        </TabsList>

        <TabsContent value="coupons" className="grid items-start gap-4 xl:grid-cols-[2fr_3fr]">
          <Card>
            <CardHeader><CardTitle><Percent /> Nouveau code promo</CardTitle></CardHeader>
            <CardContent><CouponForm /></CardContent>
          </Card>
          <Card className="overflow-hidden">
            {coupons.length === 0 ? (
              <EmptyState icon={Percent} title="Aucun code promo" description="Offrez une remise en pourcentage ou en euros à vos joueurs." />
            ) : (
              <Table>
                <TableHeader><tr><TableHead>Code</TableHead><TableHead>Remise</TableHead><TableHead className="hidden sm:table-cell">Usages</TableHead><TableHead>État</TableHead><TableHead /></tr></TableHeader>
                <TableBody>
                  {coupons.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="font-mono font-semibold">{c.code}</p>
                        {c.expiresAt && <p className="text-xs text-muted-foreground">expire le {c.expiresAt.toLocaleDateString("fr-FR")}</p>}
                      </TableCell>
                      <TableCell className="font-mono">{c.percentOff ? `-${c.percentOff}%` : `-${money(c.amountOffCents ?? 0)}`}</TableCell>
                      <TableCell className="hidden font-mono sm:table-cell">{c.usedCount}{c.maxUses ? `/${c.maxUses}` : ""}</TableCell>
                      <TableCell>{state(c.active)}</TableCell>
                      <TableCell className="text-right"><ToggleButton endpoint={`coupons/${c.id}`} active={c.active} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="creators" className="grid items-start gap-4 xl:grid-cols-[2fr_3fr]">
          <Card>
            <CardHeader><CardTitle><Users /> Nouveau créateur</CardTitle></CardHeader>
            <CardContent><CreatorCodeForm /></CardContent>
          </Card>
          <Card className="overflow-hidden">
            {creators.length === 0 ? (
              <EmptyState icon={Users} title="Aucun code créateur" description="Rémunérez un streamer à chaque achat fait avec son code." />
            ) : (
              <Table>
                <TableHeader><tr><TableHead>Code</TableHead><TableHead className="text-right">Dû</TableHead><TableHead className="hidden text-right sm:table-cell">Ventes</TableHead><TableHead>État</TableHead><TableHead /></tr></TableHeader>
                <TableBody>
                  {creators.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="font-mono font-semibold">{c.code}</p>
                        <p className="text-xs text-muted-foreground">{c.commissionPercent.toString()}% · {c._count.orders} commande(s)</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="font-mono font-semibold text-primary">{money(total(c.id, "EARNED")?._sum.amountCents ?? 0)}</p>
                        <p className="font-mono text-xs text-muted-foreground">annulé {money(total(c.id, "REVERSED")?._sum.amountCents ?? 0)}</p>
                      </TableCell>
                      <TableCell className="hidden text-right font-mono sm:table-cell">{money(total(c.id, "EARNED")?._sum.baseCents ?? 0)}</TableCell>
                      <TableCell>{state(c.active)}</TableCell>
                      <TableCell className="text-right"><ToggleButton endpoint={`creator-codes/${c.id}`} active={c.active} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="commissions">
          <Card className="overflow-hidden">
            {recent.length === 0 ? (
              <EmptyState icon={HandCoins} title="Aucune commission" description="Les commissions apparaissent après un achat payé avec un code créateur." />
            ) : (
              <Table>
                <TableHeader><tr><TableHead>Créateur</TableHead><TableHead className="hidden sm:table-cell">Commande</TableHead><TableHead>Date</TableHead><TableHead>État</TableHead><TableHead className="text-right">Montant</TableHead></tr></TableHeader>
                <TableBody>
                  {recent.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono font-semibold">{r.creatorCode.code}</TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">{r.orderId}</TableCell>
                      <TableCell className="text-xs">{r.createdAt.toLocaleDateString("fr-FR")}</TableCell>
                      <TableCell><Badge variant={r.status === "REVERSED" ? "plum" : "success"}>{r.status === "REVERSED" ? "Annulée" : "Acquise"}</Badge></TableCell>
                      <TableCell className="text-right font-mono font-semibold">{formatPrice(r.amountCents, r.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
