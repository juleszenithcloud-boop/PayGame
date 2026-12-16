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
      <header className="sticky top-0 z-40 -mx-4 mb-8 border-b border-border bg-background/75 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6">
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

      <section className="relative mb-10 overflow-hidden rounded-3xl border border-border bg-card/60 px-6 py-10 surface-glow sm:px-10 sm:py-14">
        <div aria-hidden className="absolute -right-20 -top-28 size-96 rounded-full bg-primary/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 right-48 size-72 rounded-full bg-violet/20 blur-3xl" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,hsl(0_0%_100%/0.03)_1px,transparent_1px),linear-gradient(to_bottom,hsl(0_0%_100%/0.03)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-amber-300">
            <span className="size-1.5 rounded-full bg-secondary shadow-glow-amber" /> Boutique officielle · 0 % de commission
          </p>
          <h1 className="text-gradient mt-4 font-heading text-4xl font-extrabold leading-none sm:text-6xl">{store ? store.name : "PayGame"}</h1>
          <p className="mt-4 max-w-lg text-base text-muted-foreground">Soutenez le serveur et recevez vos avantages directement en jeu, en quelques secondes.</p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            {[
              [Zap, "Livraison automatique"],
              [ShieldCheck, "Paiement sécurisé"],
              [Gift, "Cadeaux entre joueurs"],
            ].map(([Icon, text]) => {
              const I = Icon as typeof Zap;
              return (
                <li key={text as string} className="flex items-center gap-2 rounded-lg border border-border bg-black/30 px-3 py-1.5 text-foreground">
                  <I className="size-4 text-blue-300" aria-hidden /> {text as string}
                </li>
              );
            })}
          </ul>
          <div className="mt-6 md:hidden"><StorePicker current={ref} /></div>
        </div>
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
