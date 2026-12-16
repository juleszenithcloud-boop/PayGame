import { Frame } from "@/components/frame";
import { BackToShop } from "@/components/site/back-to-shop";
import { btn } from "@/components/ui/kit";

export default function CancelPage() {
  return (
    <Frame
      eyebrow="Paiement annulé"
      title="Aucun paiement effectué"
      sub="Vous n'avez pas été débité et aucune livraison n'a été déclenchée."
      actions={<BackToShop className={btn("solid")} />}
    />
  );
}
