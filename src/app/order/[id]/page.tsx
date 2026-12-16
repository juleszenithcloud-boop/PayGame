import Link from "next/link";
import type { Metadata } from "next";
import { OrderTracker } from "@/components/order-tracker";
import { getPublicOrder } from "@/lib/order-status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "PayGame · Suivi de commande", robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = await getPublicOrder((await params).id);
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-primary">Suivi de commande</p>
      <h1 className="font-heading text-4xl font-bold text-accent">{order ? "Votre commande" : "Commande introuvable"}</h1>
      {order && <OrderTracker initial={order} />}
      <Link href="/" className="w-fit rounded-md bg-accent px-5 py-2.5 font-heading text-sm font-semibold text-accent-foreground hover:bg-primary">
        Retour à la boutique
      </Link>
    </main>
  );
}
