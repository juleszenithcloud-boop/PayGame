import Link from "next/link";
import { OrderTracker } from "@/components/order-tracker";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await getPublicOrder(id) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-primary">Retour de paiement</p>
      <h1 className="font-heading text-4xl font-bold text-accent">Merci pour votre achat</h1>
      {order ? (
        <OrderTracker initial={order} />
      ) : (
        <p className="rounded-lg border border-border bg-card p-6 text-muted-foreground">Commande introuvable. Vérifiez le lien reçu après le paiement.</p>
      )}
      <p className="border-l-4 border-secondary pl-4 text-sm">
        La livraison en jeu démarre après la confirmation du paiement : le serveur récupère votre commande puis confirme son exécution.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/" className="rounded-md bg-accent px-5 py-2.5 font-heading text-sm font-semibold text-accent-foreground hover:bg-primary">
          Retour à la boutique
        </Link>
        {order && <Link href={`/order/${order.id}`} className="text-sm underline">Lien de suivi permanent</Link>}
      </div>
    </main>
  );
}
