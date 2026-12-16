"use client";

import { useState } from "react";
import { Button, Empty, Panel } from "@/components/ui/kit";
import { addToCart, removeFromCart } from "./cart";
import { Checkout } from "./checkout";
import { formatPrice, recurrenceLabel, TYPE_LABEL } from "./format";
import type { CartItem, CatalogStore } from "./types";

export function Shop({ store }: { store: CatalogStore }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartError, setCartError] = useState<string | null>(null);
  const categories = [...new Set(store.packages.map((p) => p.categoryName))];
  const count = items.reduce((n, i) => n + i.quantity, 0);

  function add(id: string) {
    const pkg = store.packages.find((p) => p.id === id);
    if (!pkg) return;
    const res = addToCart(items, pkg);
    setItems(res.items);
    setCartError(res.error ?? null);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-8">
        {count > 0 && (
          <a href="#panier" className="flex justify-between rounded-md border border-edge px-4 py-2.5 text-sm lg:hidden">
            <span>Voir le panier</span>
            <span className="font-mono">{count} article(s)</span>
          </a>
        )}
        {store.packages.length === 0 && <Panel><Empty title="Aucun pack disponible" /></Panel>}
        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="mb-3 text-sm font-bold text-dim">{cat}</h2>
            <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
              {store.packages.filter((p) => p.categoryName === cat).map((p) => {
                const inCart = items.find((i) => i.pkg.id === p.id)?.quantity ?? 0;
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
                    <div className="min-w-0 flex-1 basis-56">
                      <h3 className="break-words text-base font-bold">{p.name}</h3>
                      {p.description && <p className="text-sm text-dim">{p.description}</p>}
                      <p className={`mt-1 text-xs ${p.type === "SUBSCRIPTION" ? "text-amber" : "text-dim"}`}>{TYPE_LABEL[p.type]}</p>
                    </div>
                    <div className="ml-auto flex items-center gap-4">
                      <p className="whitespace-nowrap text-right font-mono text-lg font-semibold">
                        {formatPrice(p.priceCents, p.currency)}
                        {p.type === "SUBSCRIPTION" && <span className="ml-1 text-xs font-normal text-dim">{recurrenceLabel(p)}</span>}
                      </p>
                      <Button variant={inCart ? "quiet" : "solid"} onClick={() => add(p.id)}>
                        {inCart ? `Ajouté (${inCart})` : "Ajouter"}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div id="panier" className="min-w-0 scroll-mt-4">
        <Checkout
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
    </div>
  );
}
