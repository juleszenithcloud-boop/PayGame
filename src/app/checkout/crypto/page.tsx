import Link from "next/link";
import { formatPrice } from "@/components/shop/format";
import { db } from "@/lib/db";
import { cryptoAddresses } from "@/lib/providers/crypto";

export const dynamic = "force-dynamic";

export default async function CryptoCheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await db.order.findFirst({ where: { id, gateway: "CRYPTO" } }) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-secondary">Paiement crypto</p>
      {!order ? (
        <h1 className="font-heading text-3xl font-bold text-accent">Commande introuvable</h1>
      ) : order.status !== "PENDING" ? (
        <h1 className="font-heading text-3xl font-bold text-accent">Cette commande est déjà réglée</h1>
      ) : (
        <>
          <h1 className="font-heading text-4xl font-bold text-accent">{formatPrice(order.totalCents, order.currency)}</h1>
          <p className="border-l-4 border-secondary pl-4 text-sm">
            Indiquez la référence <code className="font-mono font-semibold">{order.id}</code> au vendeur avec le hash de votre
            transaction. La livraison démarre une fois le paiement confirmé.
          </p>
          <ul className="space-y-3">
            {cryptoAddresses().map((a) => (
              <li key={a.asset} className="rounded-lg border border-border bg-card p-4">
                <p className="font-heading font-semibold text-primary">
                  {a.asset}
                  {a.rate && <span className="ml-2 font-mono text-sm text-foreground">≈ {(order.totalCents / 100 / a.rate).toFixed(a.asset === "LTC" ? 6 : 2)}</span>}
                </p>
                <code className="block break-all font-mono text-sm">{a.address}</code>
              </li>
            ))}
          </ul>
        </>
      )}
      {order && (
        <Link href={`/checkout/success?order=${order.id}`} className="w-fit rounded-md bg-primary px-5 py-2.5 font-heading text-sm font-semibold text-primary-foreground hover:bg-accent">
          Suivre ma commande
        </Link>
      )}
    </main>
  );
}
