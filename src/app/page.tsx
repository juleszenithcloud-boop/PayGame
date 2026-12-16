import Link from "next/link";
import { Gift, PackageSearch, SearchX, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/page";
import { Shop } from "@/components/shop/shop";
import { StorePicker } from "@/components/shop/store-picker";
import { getCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const DEFAULT_STORE = "demo";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: ref } = await searchParams;
  const requested = ref?.trim() || DEFAULT_STORE;

  let store = null;
  let failed = false;
  try {
    store = await getCatalog(requested);
  } catch (err) {
    console.error("[catalog]", err);
    failed = true;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
      <nav className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/"><Logo /></Link>
        <StorePicker current={ref} />
      </nav>

      <header className="relative mb-8 overflow-hidden rounded-2xl bg-accent px-6 py-8 text-white sm:px-10">
        <div aria-hidden className="absolute -right-16 -top-24 size-72 rounded-full bg-primary/50 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-secondary/30 blur-3xl" />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-widest text-amber-300">Boutique officielle · 0 % de commission</p>
          <h1 className="mt-2 font-heading text-3xl font-bold sm:text-5xl">{store ? store.name : "PayGame"}</h1>
          <p className="mt-3 max-w-lg text-sm text-white/75">Soutenez le serveur et recevez vos avantages directement en jeu.</p>
          <ul className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
            {[
              [Zap, "Livraison automatique en jeu"],
              [ShieldCheck, "Paiement sécurisé"],
              [Gift, "Cadeaux entre joueurs"],
            ].map(([Icon, text]) => {
              const I = Icon as typeof Zap;
              return (
                <li key={text as string} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5">
                  <I className="size-3.5 text-amber-300" aria-hidden /> {text as string}
                </li>
              );
            })}
          </ul>
        </div>
      </header>

      {failed ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-red-800">
          Impossible de charger le catalogue. Vérifiez que la base de données est démarrée puis réessayez.
        </p>
      ) : !store ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={SearchX} title="Boutique introuvable" description={`Aucune boutique « ${requested} ». Saisissez un autre slug ou identifiant.`} />
        </div>
      ) : (
        <Shop store={store} />
      )}

      <footer className="mt-14 border-t border-border py-6 pb-24 lg:pb-6">
        <form action="/checkout/success" method="get" className="flex flex-wrap items-center gap-2">
          <label htmlFor="order" className="flex items-center gap-2 text-sm font-semibold text-accent">
            <PackageSearch className="size-4 text-primary" aria-hidden /> Suivre une commande
          </label>
          <Input id="order" name="order" required placeholder="ID de commande" className="h-9 w-64 font-mono text-xs" />
          <Button type="submit" variant="outline" size="sm">Voir le statut</Button>
        </form>
      </footer>
    </div>
  );
}
