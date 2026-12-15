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
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-secondary">PayGame · 0% commission</p>
          <h1 className="font-heading text-4xl font-bold text-accent">
            {store ? store.name : <>Pay<span className="text-primary">Game</span></>}
          </h1>
        </div>
        <StorePicker current={ref} />
      </header>

      {failed ? (
        <p role="alert" className="rounded-md border border-destructive bg-destructive/10 px-4 py-6 text-destructive">
          Impossible de charger le catalogue. Vérifiez que la base de données est démarrée puis réessayez.
        </p>
      ) : !store ? (
        <p className="rounded-md bg-muted px-4 py-6 text-muted-foreground">
          Boutique « <span className="font-mono">{requested}</span> » introuvable. Saisissez un autre slug ou identifiant.
        </p>
      ) : (
        <Shop store={store} />
      )}

      <footer className="mt-16 border-t border-border pt-6 text-xs text-muted-foreground">
        <form action="/checkout/success" method="get" className="flex flex-wrap items-center gap-2">
          <label htmlFor="order">Suivre une commande :</label>
          <input id="order" name="order" required placeholder="ID de commande" className="rounded-md border border-input bg-card px-2 py-1 font-mono" />
          <button type="submit" className="underline hover:text-foreground">Voir le statut</button>
        </form>
      </footer>
    </div>
  );
}
