import Link from "next/link";
import { ArrowRight, Bitcoin } from "lucide-react";
import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPrice } from "@/components/shop/format";
import { db } from "@/lib/db";
import { cryptoAddresses } from "@/lib/providers/crypto";

export const dynamic = "force-dynamic";

export default async function CryptoCheckoutPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await db.order.findFirst({ where: { id, gateway: "CRYPTO" } }) : null;

  const pending = order?.status === "PENDING";

  return (
    <StatusPage
      icon={Bitcoin}
      tone={pending ? "warning" : "primary"}
      eyebrow="Paiement crypto"
      title={!order ? "Commande introuvable" : pending ? formatPrice(order.totalCents, order.currency) : "Cette commande est déjà réglée"}
      description={pending ? "Envoyez le montant à l'une des adresses ci-dessous." : undefined}
    >
      {order && pending && (
        <>
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
            Indiquez la référence <code className="break-all font-mono font-semibold">{order.id}</code> au vendeur avec le hash de votre
            transaction. La livraison démarre une fois le paiement confirmé.
          </p>
          <ul className="space-y-3">
            {cryptoAddresses().map((a) => (
              <li key={a.asset}>
                <Card className="p-4">
                  <p className="flex items-center justify-between font-heading font-bold text-accent">
                    {a.asset}
                    {a.rate && <span className="font-mono text-sm text-primary">≈ {(order.totalCents / 100 / a.rate).toFixed(a.asset === "LTC" ? 6 : 2)}</span>}
                  </p>
                  <code className="mt-1 block break-all font-mono text-xs">{a.address}</code>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
      {order && (
        <Button asChild>
          <Link href={`/checkout/success?order=${order.id}`}>Suivre ma commande <ArrowRight /></Link>
        </Button>
      )}
    </StatusPage>
  );
}
