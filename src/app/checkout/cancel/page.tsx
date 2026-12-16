import Link from "next/link";
import { ArrowLeft, CircleSlash } from "lucide-react";
import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";

export default function CancelPage() {
  return (
    <StatusPage
      icon={CircleSlash}
      tone="warning"
      eyebrow="Paiement annulé"
      title="Aucun paiement effectué"
      description={
        <>
          Le paiement a été annulé : <strong className="text-foreground">vous n'avez pas été débité</strong> et aucune livraison n'a été
          déclenchée sur le serveur de jeu.
        </>
      }
    >
      <Button asChild>
        <Link href="/"><ArrowLeft /> Retour au catalogue</Link>
      </Button>
    </StatusPage>
  );
}
