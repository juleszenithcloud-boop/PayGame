import type { Prisma } from "@prisma/client";
import { formatPrice } from "@/components/shop/format";
import { Drawer } from "@/components/ui/drawer";
import { Status, Table, Td, Th } from "@/components/ui/kit";
import { ActionButton, CryptoConfirm } from "./actions";

export const ORDER_INCLUDE = {
  recipient: true,
  player: true,
  items: true,
  jobs: { include: { server: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

type Order = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

const fmt = (d: Date | null) => (d ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

function Details({ o }: { o: Order }) {
  const facts: [string, string | null | undefined][] = [
    ["Commande", o.id],
    ["Date", fmt(o.createdAt)],
    ["Acheteur", o.player.username],
    ["Identifiant", o.player.steamId64 ?? o.player.license ?? o.player.uuid],
    ["Bénéficiaire", o.recipient?.username],
    ["Passerelle", o.gateway],
    ["IP", o.ipAddress],
    ["E-mail", o.customerEmail],
  ];
  return (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between gap-3">
        <Status value={o.status} />
        <span className="font-mono text-lg font-semibold">{formatPrice(o.totalCents, o.currency)}</span>
      </div>
      <dl className="space-y-1.5">
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
            <dt className="text-dim">{k}</dt>
            <dd className="break-all font-mono text-[13px]">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="border-y border-line py-3">
        {o.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3">
            <span>{i.quantity}× {i.name}</span>
            <span className="font-mono">{formatPrice(i.unitPriceCents * i.quantity, o.currency)}</span>
          </li>
        ))}
      </ul>
      {o.gateway === "WALLET" && ["PAID", "DELIVERED", "PARTIALLY_DELIVERED"].includes(o.status) && (
        <ActionButton path={`orders/${o.id}/refund`} method="POST" variant="danger" confirm="Rembourser cette commande sur le solde du joueur ?">
          Rembourser au wallet
        </ActionButton>
      )}
      {o.gateway === "CRYPTO" && o.status === "PENDING" && <CryptoConfirm orderId={o.id} />}
      <div className="space-y-2">
        <h3 className="text-sm font-bold">Livraisons</h3>
        {o.jobs.length === 0 && <p className="text-dim">Aucun job de livraison.</p>}
        {o.jobs.map((j) => (
          <div key={j.id} className="space-y-1.5 rounded-md border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Status value={j.status} />
              <span className="text-xs text-dim">{j.server.name} · {j.attempts} tentative(s)</span>
            </div>
            <code className="block break-all text-xs">{j.command}</code>
            <p className="text-xs text-dim">{j.trigger} · livré : {fmt(j.deliveredAt)}</p>
            {j.executionLog && <p className="whitespace-pre-wrap break-words font-mono text-xs text-dim">{j.executionLog}</p>}
            {j.status === "FAILED" && <ActionButton path={`jobs/${j.id}/retry`} method="POST">Relancer</ActionButton>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrdersTable({ orders }: { orders: Order[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Joueur</Th>
          <Th className="hidden sm:table-cell">Statut</Th>
          <Th className="hidden md:table-cell">Date</Th>
          <Th className="text-right">Montant</Th>
          <Th><span className="sr-only">Détail</span></Th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id}>
            <Td>
              <p className="font-medium">
                {o.player.username}
                {o.recipient && <span className="font-normal text-dim"> → {o.recipient.username}</span>}
              </p>
              <p className="text-[13px] text-dim">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
              <p className="sm:hidden"><Status value={o.status} /></p>
            </Td>
            <Td className="hidden sm:table-cell"><Status value={o.status} /></Td>
            <Td className="hidden whitespace-nowrap font-mono text-[13px] text-dim md:table-cell">{fmt(o.createdAt)}</Td>
            <Td className="whitespace-nowrap text-right font-mono font-semibold">{formatPrice(o.totalCents, o.currency)}</Td>
            <Td className="w-px text-right">
              <Drawer title="Détail de la commande" trigger={<>Voir<span className="sr-only"> la commande de {o.player.username}</span></>}>
                <Details o={o} />
              </Drawer>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
