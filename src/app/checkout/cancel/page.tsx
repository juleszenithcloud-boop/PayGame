import Link from "next/link";
import { Frame } from "@/components/frame";
import { btn } from "@/components/ui/kit";

export default function CancelPage() {
  return (
    <Frame
      eyebrow="Paiement annulé"
      title="Aucun paiement effectué"
      sub="Vous n'avez pas été débité et aucune livraison n'a été déclenchée."
      actions={<Link href="/" className={btn("solid")}>Retour à la boutique</Link>}
    />
  );
}
