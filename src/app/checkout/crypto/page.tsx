import Link from "next/link";
import { Frame } from "@/components/frame";
import { formatPrice } from "@/components/shop/format";
import { Panel, btn } from "@/components/ui/kit";
import { db } from "@/lib/db";
import { cryptoAddresses } from "@/lib/providers/crypto";

export const dynamic = "force-dynamic";

export default async function CryptoCheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await db.order.findFirst({ where: { id, gateway: "CRYPTO" } }) : null;
  const pending = order?.status === "PENDING";

  return (
    <Frame
      eyebrow="Paiement crypto"
      title={!order ? "Commande introuvable" : pending ? formatPrice(order.totalCents, order.currency) : "Commande déjà réglée"}
      sub={pending ? "Envoyez le montant à l'une des adresses, puis transmettez la référence et le hash de la transaction au vendeur." : undefined}
      actions={order ? <Link href={`/checkout/success?order=${order.id}`} className={btn("solid")}>Suivre ma commande</Link> : null}
    >
      {order && pending && (
        <div className="space-y-4">
          <p className="break-all font-mono text-sm text-dim">Référence {order.id}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {cryptoAddresses().map((a) => (
              <Panel
                key={a.asset}
                title={a.asset}
                aside={a.rate ? <span className="font-mono text-sm">≈ {(order.totalCents / 100 / a.rate).toFixed(a.asset === "LTC" ? 6 : 2)}</span> : null}
              >
                <p className="break-all p-4 font-mono text-xs">{a.address}</p>
              </Panel>
            ))}
          </div>
        </div>
      )}
    </Frame>
  );
}
