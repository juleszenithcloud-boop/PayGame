import Link from "next/link";
import { Frame } from "@/components/frame";
import { btn } from "@/components/ui/kit";

export default function CancelPage() {
  return (
    <Frame title="Paiement annulé" sub="Vous n'avez pas été débité et aucune livraison n'a été déclenchée.">
      <Link href="/" className={btn("solid")}>Retour à la boutique</Link>
    </Frame>
  );
}
