import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, PackageSearch, SearchX } from "lucide-react";
import { OrderTracker } from "@/components/order-tracker";
import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "PayGame · Suivi de commande", robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = await getPublicOrder((await params).id);
  return (
    <StatusPage
      icon={order ? PackageSearch : SearchX}
      tone={order ? "primary" : "warning"}
      eyebrow="Suivi de commande"
      title={order ? "Votre commande" : "Commande introuvable"}
      description={order ? undefined : "Vérifiez le lien reçu après le paiement."}
    >
      {order && <OrderTracker initial={order} />}
      <Button variant="outline" asChild>
        <Link href="/"><ArrowLeft /> Retour à la boutique</Link>
      </Button>
    </StatusPage>
  );
}
