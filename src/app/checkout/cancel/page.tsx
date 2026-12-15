import Link from "next/link";

export default function CancelPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-secondary">Paiement annulé</p>
      <h1 className="font-heading text-4xl font-bold text-accent">Aucun paiement effectué</h1>
      <p className="text-lg text-muted-foreground">
        Le paiement a été annulé : <strong className="text-foreground">vous n'avez pas été débité</strong> et aucune livraison
        n'a été déclenchée sur le serveur de jeu.
      </p>
      <Link
        href="/"
        className="w-fit rounded-md bg-primary px-5 py-2.5 font-heading text-sm font-semibold text-primary-foreground transition hover:bg-accent"
      >
        Retour au catalogue
      </Link>
    </main>
  );
}
