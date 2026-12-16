import type { Metadata } from "next";
import { Frame } from "@/components/frame";
import { BackToShop } from "@/components/site/back-to-shop";
import { OrderTracker } from "@/components/order-tracker";
import { btn } from "@/components/ui/kit";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "PayGame · Suivi de commande", robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = await getPublicOrder((await params).id);
  return (
    <Frame
      eyebrow="Suivi de commande"
      title={order ? "Votre commande" : "Commande introuvable"}
      sub={order ? undefined : "Vérifiez le lien reçu après le paiement."}
      actions={<BackToShop className={btn()} />}
    >
      {order && <OrderTracker initial={order} />}
    </Frame>
  );
}
