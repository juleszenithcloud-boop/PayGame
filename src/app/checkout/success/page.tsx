import Link from "next/link";
import { Frame } from "@/components/frame";
import { BackToShop } from "@/components/site/back-to-shop";
import { OrderTracker } from "@/components/order-tracker";
import { btn } from "@/components/ui/kit";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";

export default async function SuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: id } = await searchParams;
  const order = id ? await getPublicOrder(id) : null;
  return (
    <Frame
      eyebrow="Retour de paiement"
      title={order ? "Merci pour votre achat" : "Commande introuvable"}
      sub={order ? "La livraison démarre après la confirmation du paiement." : "Saisissez le numéro de commande dans la barre du haut."}
      actions={
        <>
          <BackToShop className={btn()} />
          {order && <Link href={`/order/${order.id}`} className={btn("solid")}>Lien de suivi permanent</Link>}
        </>
      }
    >
      {order && <OrderTracker initial={order} />}
    </Frame>
  );
}
