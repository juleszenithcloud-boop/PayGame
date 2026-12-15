import type { CartItem, CatalogPackage } from "./types";

export const MAX_QUANTITY = 99;

export interface CartResult {
  items: CartItem[];
  error?: string;
}

/** Règle métier : un abonnement s'achète seul, en quantité 1. */
export function addToCart(items: CartItem[], pkg: CatalogPackage): CartResult {
  const hasSubscription = items.some((i) => i.pkg.type === "SUBSCRIPTION");
  if (pkg.type === "SUBSCRIPTION") {
    if (items.length > 0 && !(items.length === 1 && items[0]?.pkg.id === pkg.id)) {
      return { items, error: "Un abonnement s'achète seul : videz d'abord votre panier." };
    }
    return { items: [{ pkg, quantity: 1 }] };
  }
  if (hasSubscription) {
    return { items, error: "Votre panier contient un abonnement, qui doit être acheté seul." };
  }
  const existing = items.find((i) => i.pkg.id === pkg.id);
  if (!existing) return { items: [...items, { pkg, quantity: 1 }] };
  return {
    items: items.map((i) => (i.pkg.id === pkg.id ? { ...i, quantity: Math.min(i.quantity + 1, MAX_QUANTITY) } : i)),
  };
}

export function removeFromCart(items: CartItem[], packageId: string): CartItem[] {
  return items.flatMap((i) => {
    if (i.pkg.id !== packageId) return [i];
    return i.quantity > 1 ? [{ ...i, quantity: i.quantity - 1 }] : [];
  });
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.pkg.priceCents * i.quantity, 0);
}
