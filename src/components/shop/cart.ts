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

export type IdKind = "steamId64" | "license" | "uuid";

export interface CheckoutFormInput {
  storeId: string;
  items: CartItem[];
  username: string;
  idKind: IdKind;
  playerId: string;
  email?: string;
  couponCode: string;
  creatorCode: string;
  gateway?: string;
  walletToken?: string;
  gift?: { username: string; playerId: string };
}

/** Corps de `POST /api/checkout` (sans clé d'idempotence) : champs nettoyés, codes en majuscules. */
export function buildCheckoutBody(f: CheckoutFormInput) {
  const coupon = f.couponCode.trim().toUpperCase();
  const creator = f.creatorCode.trim().toUpperCase();
  return {
    storeId: f.storeId,
    player: { username: f.username.trim(), [f.idKind]: f.playerId.trim() } as { username: string } & Partial<Record<IdKind, string>>,
    items: f.items.map((i) => ({ packageId: i.pkg.id, quantity: i.quantity })),
    // Le bénéficiaire joue au même jeu : même type d'identifiant que l'acheteur.
    ...(f.gift ? { recipient: { username: f.gift.username.trim(), [f.idKind]: f.gift.playerId.trim() } } : {}),
    ...(f.email?.trim() ? { customerEmail: f.email.trim() } : {}),
    ...(coupon ? { couponCode: coupon } : {}),
    ...(creator ? { creatorCode: creator } : {}),
    ...(f.gateway ? { gateway: f.gateway } : {}),
    ...(f.gateway === "WALLET" && f.walletToken?.trim() ? { walletToken: f.walletToken.trim() } : {}),
  };
}

export interface IdempotencyAttempt {
  fingerprint: string;
  key: string;
}

/**
 * Même contenu => même clé (double-clic / retry réutilisent la même commande côté serveur).
 * Contenu modifié (panier, joueur, codes) => nouvelle clé, sinon l'API renverrait l'ancienne commande.
 */
export function resolveIdempotencyKey(
  last: IdempotencyAttempt | null,
  body: ReturnType<typeof buildCheckoutBody>,
  generate: () => string = () => crypto.randomUUID(),
): IdempotencyAttempt {
  const fingerprint = JSON.stringify(body);
  return last?.fingerprint === fingerprint ? last : { fingerprint, key: generate() };
}
