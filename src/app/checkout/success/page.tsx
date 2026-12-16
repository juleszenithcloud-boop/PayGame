import Link from "next/link";
import { ArrowLeft, Link2, PartyPopper, SearchX } from "lucide-react";
import { OrderTracker } from "@/components/order-tracker";
import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await getPublicOrder(id) : null;

  return (
    <StatusPage
      icon={order ? PartyPopper : SearchX}
      tone={order ? "success" : "warning"}
      eyebrow="Retour de paiement"
      title={order ? "Merci pour votre achat" : "Commande introuvable"}
      description={order ? "La livraison en jeu démarre après la confirmation du paiement." : "Vérifiez le lien reçu après le paiement."}
    >
      {order && <OrderTracker initial={order} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" asChild className={order ? "" : "sm:col-span-2"}>
          <Link href="/"><ArrowLeft /> Retour à la boutique</Link>
        </Button>
        {order && (
          <Button asChild>
            <Link href={`/order/${order.id}`}><Link2 /> Lien de suivi permanent</Link>
          </Button>
        )}
      </div>
    </StatusPage>
  );
}
