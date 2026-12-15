import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; hint: string }> = {
  PENDING: { label: "En attente de confirmation", hint: "Stripe n'a pas encore confirmé le paiement. Rechargez cette page dans quelques secondes." },
  PAID: { label: "Paiement confirmé", hint: "Votre commande est dans la file de livraison." },
  DELIVERED: { label: "Livrée", hint: "Les commandes ont été exécutées sur le serveur de jeu." },
  PARTIALLY_DELIVERED: { label: "Partiellement livrée", hint: "Certaines livraisons ont échoué ; le support peut intervenir." },
  REFUNDED: { label: "Remboursée", hint: "Cette commande a été remboursée." },
  DISPUTED: { label: "Litige en cours", hint: "Un litige est ouvert sur ce paiement." },
};

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: orderId } = await searchParams;
  const order = orderId
    ? await db.order.findUnique({
        where: { id: orderId },
        select: { id: true, status: true, totalCents: true, currency: true },
      })
    : null;
  const status = order ? STATUS[order.status] : undefined;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-primary">Retour de paiement</p>
      <h1 className="font-heading text-4xl font-bold text-accent">Merci pour votre achat</h1>

      <section className="rounded-lg border border-border bg-card p-6">
        {order && status ? (
          <dl className="space-y-4">
            <div>
              <dt className="text-sm text-muted-foreground">Statut</dt>
              <dd className="mt-1 inline-block rounded-md bg-primary px-3 py-1 font-heading text-sm font-semibold text-primary-foreground">
                {status.label}
              </dd>
              <p className="mt-2 text-sm text-muted-foreground">{status.hint}</p>
            </div>
            <div className="flex justify-between border-t border-border pt-4">
              <div>
                <dt className="text-sm text-muted-foreground">Commande</dt>
                <dd className="font-mono text-sm">{order.id}</dd>
              </div>
              <div className="text-right">
                <dt className="text-sm text-muted-foreground">Total</dt>
                <dd className="font-mono text-sm">
                  {(order.totalCents / 100).toFixed(2)} {order.currency}
                </dd>
              </div>
            </div>
          </dl>
        ) : (
          <p className="text-muted-foreground">Commande introuvable. Vérifiez le lien reçu après le paiement.</p>
        )}
      </section>

      <p className="border-l-4 border-secondary pl-4 text-sm text-foreground">
        La livraison en jeu n'est pas instantanée à l'écran : elle démarre après la confirmation de Stripe (webhook), puis le
        serveur de jeu récupère votre commande dans la file de livraison et confirme son exécution.
      </p>

      <Link
        href="/"
        className="w-fit rounded-md bg-accent px-5 py-2.5 font-heading text-sm font-semibold text-accent-foreground transition hover:bg-primary"
      >
        Retour à la boutique
      </Link>
    </main>
  );
}
