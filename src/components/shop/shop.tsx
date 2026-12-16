"use client";

import { useRef, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Button, Empty, cx } from "@/components/ui/kit";
import { addToCart, removeFromCart } from "./cart";
import { CartSheet } from "./cart-sheet";
import { PackCard } from "./pack-card";
import type { CartItem, CatalogStore } from "./types";

const STEPS = [
  ["Choisissez", "Un pack unique, un abonnement ou une recharge."],
  ["Identifiez le joueur", "Vous, ou la personne à qui vous l'offrez."],
  ["Recevez en jeu", "Le serveur exécute la livraison après le paiement."],
];

export function Shop({ store, current }: { store: CatalogStore; current?: string }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartError, setCartError] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  const categories = [...new Set(store.packages.map((p) => p.categoryName))];
  const visible = store.packages.filter((p) => !category || p.categoryName === category);
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const openCart = () => sheet.current?.showModal();

  function add(id: string) {
    const pkg = store.packages.find((p) => p.id === id);
    if (!pkg) return;
    const res = addToCart(items, pkg);
    setItems(res.items);
    setCartError(res.error ?? null);
    // Une règle de panier refuse l'ajout : on l'explique dans le panier.
    if (res.error) openCart();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        store={current}
        action={
          <Button variant={count ? "solid" : "quiet"} size="sm" className="h-9" onClick={openCart}>
            Panier
            <span className="min-w-6 rounded bg-black/30 px-1.5 text-center font-mono text-xs">{count}</span>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16">
        <div className="border-b border-line py-10">
          <p className="text-sm text-accent">Boutique officielle</p>
          <h1 className="mt-1 break-words text-3xl font-bold sm:text-4xl">{store.name}</h1>
          <p className="mt-2 max-w-xl text-dim">Soutenez le serveur. Vos avantages arrivent directement en jeu.</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Catégories">
            {[null, ...categories].map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cx("h-9 rounded-md border px-3 text-sm", category === c ? "border-accent bg-raised" : "border-line text-dim hover:text-ink")}
              >
                {c ?? "Tout"}
              </button>
            ))}
          </div>
          <p className="font-mono text-[13px] text-dim">{visible.length} pack(s)</p>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-lg border border-line bg-panel">
            <Empty title="Aucun pack disponible">Revenez bientôt.</Empty>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <PackCard key={p.id} pkg={p} quantity={items.find((i) => i.pkg.id === p.id)?.quantity ?? 0} onAdd={() => add(p.id)} onOpenCart={openCart} />
            ))}
          </ul>
        )}

        <section aria-label="Comment ça marche" className="mt-16 border-t border-line pt-8">
          <h2 className="text-lg font-bold">Comment ça marche</h2>
          <ol className="mt-4 grid gap-6 sm:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title}>
                <p className="font-mono text-sm text-accent">0{i + 1}</p>
                <p className="mt-1 font-medium">{title}</p>
                <p className="text-sm text-dim">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <SiteFooter />

      <CartSheet
        ref={sheet}
        storeId={store.id}
        gateways={store.gateways}
        items={items}
        cartError={cartError}
        onAdd={(i) => add(i.pkg.id)}
        onRemove={(id) => {
          setItems(removeFromCart(items, id));
          setCartError(null);
        }}
      />
    </div>
  );
}
