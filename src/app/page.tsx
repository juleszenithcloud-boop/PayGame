import Link from "next/link";
import { Gift, PackageSearch, SearchX, Shield, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/page";
import { NavCart } from "@/components/shop/nav-cart";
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
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <header className="sticky top-0 z-40 -mx-4 mb-8 border-b border-border bg-background px-4 sm:-mx-6 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <Link href="/"><Logo /></Link>
          <div className="hidden md:block"><StorePicker current={ref} /></div>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex"><a href="#suivi"><PackageSearch /> Suivi</a></Button>
            <Button variant="ghost" size="icon" asChild><Link href="/admin" aria-label="Espace admin"><Shield /></Link></Button>
            {store && <NavCart />}
          </div>
        </div>
      </header>

      <section className="mb-8 border-b border-border pb-8">
        <h1 className="font-heading text-3xl font-bold text-accent">{store ? store.name : "PayGame"}</h1>
        <p className="mt-2 max-w-lg text-muted-foreground">Soutenez le serveur et recevez vos avantages directement en jeu.</p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {[
            [Zap, "Livraison automatique"],
            [ShieldCheck, "Paiement sécurisé"],
            [Gift, "Cadeaux entre joueurs"],
          ].map(([Icon, text]) => {
            const I = Icon as typeof Zap;
            return (
              <li key={text as string} className="flex items-center gap-2">
                <I className="size-4" strokeWidth={1.5} aria-hidden /> {text as string}
              </li>
            );
          })}
        </ul>
        <div className="mt-5 md:hidden"><StorePicker current={ref} /></div>
      </section>

      {failed ? (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-6 text-red-400">
          Impossible de charger le catalogue. Vérifiez que la base de données est démarrée puis réessayez.
        </p>
      ) : !store ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={SearchX} title="Boutique introuvable" description={`Aucune boutique « ${requested} ». Saisissez un autre slug ou identifiant.`} />
        </div>
      ) : (
        <Shop store={store} />
      )}

      <footer id="suivi" className="mt-14 scroll-mt-24 border-t border-border py-6 pb-24 lg:pb-6">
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
