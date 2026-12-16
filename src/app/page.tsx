import Link from "next/link";
import { Shop } from "@/components/shop/shop";
import { Brand, Button, Empty, Input, Notice, Panel, btn } from "@/components/ui/kit";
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
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/"><Brand /></Link>
          <nav className="flex items-center gap-2">
            <a href="#suivi" className={btn("quiet", "sm")}>Suivi</a>
            <Link href="/admin" className={btn("quiet", "sm")}>Admin</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <div>
          <h1 className="break-words text-2xl font-bold">{store ? store.name : "PayGame"}</h1>
          <p className="text-dim">Vos achats sont livrés automatiquement en jeu. Vous pouvez aussi les offrir.</p>
        </div>

        {failed ? (
          <Notice>Impossible de charger le catalogue. Vérifiez que la base de données est démarrée.</Notice>
        ) : !store ? (
          <Panel><Empty title="Boutique introuvable">Aucune boutique « {requested} ».</Empty></Panel>
        ) : (
          <Shop store={store} />
        )}
      </main>

      <footer id="suivi" className="border-t border-line">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:grid-cols-2">
          <form action="/checkout/success" method="get">
            <label htmlFor="order" className="mb-1.5 block text-[13px] text-dim">Suivre une commande</label>
            <div className="flex gap-2">
              <Input id="order" name="order" required placeholder="ID de commande" className="font-mono" />
              <Button type="submit">Voir</Button>
            </div>
          </form>
          <form action="/" method="get">
            <label htmlFor="store" className="mb-1.5 block text-[13px] text-dim">Changer de boutique</label>
            <div className="flex gap-2">
              <Input id="store" name="store" defaultValue={ref} placeholder="slug ou ID" className="font-mono" />
              <Button type="submit">Ouvrir</Button>
            </div>
          </form>
        </div>
      </footer>
    </>
  );
}
