"use client";

import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Bouton panier de la navbar : reçoit le compte du panier et demande son ouverture (événements fenêtre). */
export function NavCart() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const on = (e: Event) => setCount((e as CustomEvent<number>).detail);
    window.addEventListener("paygame:cart-count", on);
    return () => window.removeEventListener("paygame:cart-count", on);
  }, []);
  return (
    <Button size="sm" onClick={() => window.dispatchEvent(new Event("paygame:open-cart"))} aria-label={`Panier, ${count} article(s)`}>
      <ShoppingBag /> <span className="hidden sm:inline">Panier</span>
      <span className="grid min-w-5 place-items-center rounded-full bg-white/20 px-1.5 font-mono text-xs">{count}</span>
    </Button>
  );
}
