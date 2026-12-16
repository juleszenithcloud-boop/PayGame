"use client";

import { useState } from "react";
import { addToCart, removeFromCart } from "./cart";
import { CartPanel } from "./cart-panel";
import { PackageCard } from "./package-card";
import type { CartItem, CatalogStore } from "./types";

export function Shop({ store }: { store: CatalogStore }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartError, setCartError] = useState<string | null>(null);

  const categories = [...new Set(store.packages.map((p) => p.categoryName))];

  function add(pkgId: string) {
    const pkg = store.packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    const res = addToCart(items, pkg);
    setItems(res.items);
    setCartError(res.error ?? null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-10">
        {store.packages.length === 0 && (
          <p className="rounded-md bg-muted px-4 py-6 text-muted-foreground">Cette boutique n'a aucun pack disponible pour le moment.</p>
        )}
        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="mb-4 border-b-2 border-primary pb-2 font-heading text-2xl font-bold text-accent">{cat}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {store.packages
                .filter((p) => p.categoryName === cat)
                .map((p) => (
                  <PackageCard key={p.id} pkg={p} inCart={items.find((i) => i.pkg.id === p.id)?.quantity ?? 0} onAdd={() => add(p.id)} />
                ))}
            </div>
          </section>
        ))}
      </div>

      <CartPanel
        storeId={store.id}
        gateways={store.gateways}
        items={items}
        cartError={cartError}
        onAdd={(i) => add(i.pkg.id)}
        onRemove={(id) => {
          setItems(removeFromCart(items, id));
          setCartError(null);
        }}
        onClear={() => {
          setItems([]);
          setCartError(null);
        }}
      />
    </div>
  );
}
