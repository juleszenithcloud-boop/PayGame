"use client";

import { useEffect, useState } from "react";
import { PackageOpen, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/page";
import { addToCart, cartTotal, removeFromCart } from "./cart";
import { CartPanel } from "./cart-panel";
import { formatPrice } from "./format";
import { PackageCard } from "./package-card";
import type { CartItem, CatalogStore } from "./types";

export function Shop({ store }: { store: CatalogStore }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartError, setCartError] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const count = items.reduce((n, i) => n + i.quantity, 0);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("paygame:cart-count", { detail: count }));
  }, [count]);
  useEffect(() => {
    const open = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) document.getElementById("cart")?.scrollIntoView({ behavior: "smooth", block: "start" });
      else setCartOpen(true);
    };
    window.addEventListener("paygame:open-cart", open);
    return () => window.removeEventListener("paygame:open-cart", open);
  }, []);
  const categories = [...new Set(store.packages.map((p) => p.categoryName))];

  function add(pkgId: string) {
    const pkg = store.packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    const res = addToCart(items, pkg);
    setItems(res.items);
    setCartError(res.error ?? null);
  }

  return (
    <div className="grid gap-8 pb-20 lg:grid-cols-[1fr_23rem] lg:items-start lg:pb-0">
      <div className="space-y-10">
        {store.packages.length === 0 && (
          <div className="rounded-xl border border-border bg-card">
            <EmptyState icon={PackageOpen} title="Boutique vide" description="Cette boutique n'a aucun pack disponible pour le moment." />
          </div>
        )}
        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="mb-4 flex items-center gap-3 font-heading text-2xl font-extrabold text-accent">
              {cat}
              <span className="h-px flex-1 bg-gradient-to-r from-border to-transparent" aria-hidden />
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {store.packages
                .filter((p) => p.categoryName === cat)
                .map((p) => (
                  <PackageCard key={p.id} pkg={p} inCart={items.find((i) => i.pkg.id === p.id)?.quantity ?? 0} onAdd={() => add(p.id)} />
                ))}
            </div>
          </section>
        ))}
      </div>

      {/* Une seule instance : colonne fixe sur desktop, tiroir sur mobile (la saisie est conservée). */}
      {cartOpen && <button type="button" aria-label="Fermer le panier" className="fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setCartOpen(false)} />}
      <div className={`${cartOpen ? "fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto" : "hidden"} lg:sticky lg:top-24" id="cart lg:z-auto lg:block lg:max-h-none lg:overflow-visible`}>
        {cartOpen && (
          <Button variant="outline" size="icon" aria-label="Fermer" className="absolute right-4 top-3 z-10 lg:hidden" onClick={() => setCartOpen(false)}>
            <X />
          </Button>
        )}
        <div className={cartOpen ? "[&_aside>div:first-child]:pr-16 lg:[&_aside>div:first-child]:pr-5" : ""}>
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
      </div>

      {!cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-sidebar/90 p-3 backdrop-blur lg:hidden">
          <Button size="lg" className="w-full justify-between" onClick={() => setCartOpen(true)}>
            <span className="flex items-center gap-2"><ShoppingBag /> Panier ({count})</span>
            <span className="font-mono">{formatPrice(cartTotal(items), store.currency)}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
