import type { Prisma } from "@prisma/client";
import { Eye, Gift } from "lucide-react";
import { formatPrice } from "@/components/shop/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CryptoConfirmForm, WalletRefundButton } from "./order-actions";
import { RetryButton } from "./retry-button";

export const ORDER_INCLUDE = {
  recipient: true,
  player: true,
  items: true,
  jobs: { include: { server: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

type Order = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

const GATEWAY = { STRIPE: "Stripe", PAYPAL: "PayPal", CRYPTO: "Crypto", WALLET: "Wallet" } as const;
const fmt = (d: Date | null) => (d ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-all font-mono text-xs text-accent">{children}</dd>
    </div>
  );
}

function OrderDetails({ o }: { o: Order }) {
  return (
    <div className="space-y-5 p-6">
      <div className="space-y-2 pr-8">
        <StatusBadge status={o.status} />
        <p className="font-heading text-2xl font-bold text-accent">{formatPrice(o.totalCents, o.currency)}</p>
        <p className="break-all font-mono text-xs text-muted-foreground">{o.id}</p>
      </div>
      <Separator />
      <dl className="grid grid-cols-2 gap-4">
        <Field label="Acheteur">{o.player.username}</Field>
        <Field label="Identifiant">{o.player.steamId64 ?? o.player.license ?? o.player.uuid}</Field>
        {o.recipient && <Field label="Bénéficiaire">{o.recipient.username}</Field>}
        <Field label="Passerelle">{o.gateway}</Field>
        <Field label="Date">{fmt(o.createdAt)}</Field>
        <Field label="IP">{o.ipAddress ?? "inconnue"}</Field>
        {o.customerEmail && <Field label="E-mail">{o.customerEmail}</Field>}
      </dl>
      <ul className="rounded-lg border border-border">
        {o.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 border-b border-border px-3 py-2 text-sm last:border-0">
            <span>{i.quantity}× {i.name}</span>
            <span className="font-mono">{formatPrice(i.unitPriceCents * i.quantity, o.currency)}</span>
          </li>
        ))}
      </ul>
      {o.gateway === "WALLET" && ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"].includes(o.status) && <WalletRefundButton orderId={o.id} />}
      {o.gateway === "CRYPTO" && o.status === "PENDING" && <CryptoConfirmForm orderId={o.id} />}
      <div>
        <p className="mb-2 font-heading font-bold text-accent">Livraisons</p>
        {o.jobs.length === 0 && <p className="text-sm text-muted-foreground">Aucun job de livraison.</p>}
        <ul className="space-y-2">
          {o.jobs.map((j) => (
            <li key={j.id} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={j.status} />
                <span className="text-xs text-muted-foreground">{j.server.name} · {j.attempts} tentative(s)</span>
              </div>
              <p className="break-all rounded-md bg-stone-100 px-2 py-1.5 font-mono text-xs">{j.command}</p>
              <p className="text-xs text-muted-foreground">{j.trigger} · livré : {fmt(j.deliveredAt)}</p>
              {j.executionLog && <p className="whitespace-pre-wrap break-words font-mono text-xs text-muted-foreground">{j.executionLog}</p>}
              {j.status === "FAILED" && <RetryButton jobId={j.id} />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function OrdersTable({ orders }: { orders: Order[] }) {
  return (
    <Table>
      <TableHeader>
        <tr>
          <TableHead>Joueur</TableHead>
          <TableHead className="hidden sm:table-cell">Statut · Date</TableHead>
          <TableHead className="hidden min-[1400px]:table-cell">Serveur · Paiement</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead><span className="sr-only">Détail</span></TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {orders.map((o) => (
          <TableRow key={o.id}>
            <TableCell>
              <p className="text-base font-bold text-accent">{o.player.username}</p>
              <p className="max-w-36 truncate text-sm font-medium text-foreground sm:max-w-60">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
              <span className="mt-1 inline-block sm:hidden"><StatusBadge status={o.status} /></span>
              {o.recipient && (
                <p className="flex items-center gap-1 text-sm font-medium text-amber-700">
                  <Gift className="size-3" aria-hidden /> pour {o.recipient.username}
                </p>
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <StatusBadge status={o.status} />
              <p className="mt-1 whitespace-nowrap font-mono text-xs text-muted-foreground">{fmt(o.createdAt)}</p>
            </TableCell>
            <TableCell className="hidden min-[1400px]:table-cell">
              <p className="max-w-36 truncate text-sm font-medium text-accent">{[...new Set(o.jobs.map((j) => j.server.name))].join(", ") || "—"}</p>
              <Badge variant={o.gateway === "PAYPAL" ? "warning" : o.gateway === "STRIPE" ? "default" : "plum"} className="mt-1">{GATEWAY[o.gateway]}</Badge>
            </TableCell>
            <TableCell className="whitespace-nowrap text-right font-mono text-base font-bold text-accent">{formatPrice(o.totalCents, o.currency)}</TableCell>
            <TableCell>
              <div className="flex items-center justify-end gap-1">
              {o.jobs.filter((j) => j.status === "FAILED").slice(0, 1).map((j) => <RetryButton key={j.id} jobId={j.id} iconOnly />)}
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Détail de la commande de ${o.player.username}`}><Eye /></Button>
                </DialogTrigger>
                <SheetContent title="Détail de la commande">
                  <OrderDetails o={o} />
                </SheetContent>
              </Dialog>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
