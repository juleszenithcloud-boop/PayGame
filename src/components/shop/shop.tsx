"use client";

import { useRef, useState } from "react";
import { RememberShop } from "@/components/site/back-to-shop";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Button, Empty, btn, cx } from "@/components/ui/kit";
import { rgb, type Appearance } from "@/lib/appearance";
import { addToCart, removeFromCart } from "./cart";
import { CartSheet } from "./cart-sheet";
import { PackCard } from "./pack-card";
import type { CartItem, CatalogStore } from "./types";

const STEPS = [
  ["Choisissez", "Un pack unique, un abonnement ou une recharge."],
  ["Identifiez le joueur", "Vous, ou la personne à qui vous l'offrez."],
  ["Recevez en jeu", "Le serveur exécute la livraison après le paiement."],
];

export function Shop({ store, current, look }: { store: CatalogStore; current?: string; look: Appearance & { emailEnabled?: boolean } }) {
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
    <div className="pg-shop flex min-h-screen flex-col" style={{ "--accent": rgb(look.accentColor) } as React.CSSProperties}>
      {look.customCss && <style>{look.customCss}</style>}
      <RememberShop slug={store.slug} />
      <SiteHeader
        store={current}
        logo={look.logoUrl}
        action={
          <Button variant={count ? "solid" : "quiet"} size="sm" className="h-9" onClick={openCart}>
            Panier
            <span className="min-w-6 rounded-full bg-ink/10 px-1.5 text-center font-mono text-xs">{count}</span>
          </Button>
        }
      />

      <main className="flex-1">
        {look.bannerUrl && <img src={look.bannerUrl} alt="" className="h-48 w-full object-cover sm:h-64" />}
        <section className="pg-hero mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 md:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0">
            <h1 className="break-words text-4xl font-extrabold leading-tight sm:text-5xl">
              {look.headline || (
                <>
                  {store.name}, <span className="underline decoration-accent decoration-4 underline-offset-8">livré en jeu</span> à la seconde près.
                </>
              )}
            </h1>
            <p className="mt-4 max-w-xl text-lg text-dim">{look.tagline || "Grades, abonnements et crédits. Payez, le serveur s'occupe du reste."}</p>
            <a href="#packs" className={cx(btn("solid"), "mt-6 h-12 px-6")}>Voir les packs</a>
          </div>
          <ol aria-label="Comment ça marche" className="rounded-xl bg-soft p-3">
            <li className="rounded-lg border border-line bg-bg px-5">
              {STEPS.map(([title, text], i) => (
                <div key={title} className="flex gap-4 border-t border-line py-4 first:border-0">
                  <span className="h-fit rounded-full bg-soft px-2.5 font-mono text-xs font-bold text-accent">0{i + 1}</span>
                  <div>
                    <p className="font-bold">{title}</p>
                    <p className="text-sm text-dim">{text}</p>
                  </div>
                </div>
              ))}
            </li>
          </ol>
        </section>

        <section id="packs" className="pg-packs scroll-mt-32 bg-raised">
          <div className="mx-auto max-w-7xl px-4 pb-16 pt-10">
            <h2 className="text-3xl font-extrabold">Les packs</h2>
        <div className="flex flex-wrap items-center justify-between gap-3 py-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Catégories">
            {[null, ...categories].map((c) => (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cx("h-9 rounded-md border px-4 text-sm font-semibold", category === c ? "border-ink bg-ink text-white" : "border-edge bg-bg text-dim hover:text-ink")}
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

          </div>
        </section>
      </main>

      <SiteFooter />

      <CartSheet
        ref={sheet}
        storeId={store.id}
        emailEnabled={look.emailEnabled}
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
