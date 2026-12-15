import { describe, expect, it } from "vitest";
import {
  MAX_QUANTITY,
  addToCart,
  buildCheckoutBody,
  cartTotal,
  removeFromCart,
  resolveIdempotencyKey,
  type CheckoutFormInput,
} from "./cart";
import type { CartItem, CatalogPackage } from "./types";

const pkg = (over: Partial<CatalogPackage> & { id: string }): CatalogPackage => ({
  name: over.id,
  description: null,
  type: "ONE_TIME",
  priceCents: 1000,
  currency: "EUR",
  billingInterval: null,
  billingIntervalCount: 1,
  categoryName: "Grades",
  ...over,
});

const vip = pkg({ id: "vip", priceCents: 1999 });
const pet = pkg({ id: "pet", priceCents: 500 });
const sub = pkg({ id: "sub", type: "SUBSCRIPTION", priceCents: 499, billingInterval: "MONTH" });
const sub2 = pkg({ id: "sub2", type: "SUBSCRIPTION", priceCents: 999, billingInterval: "MONTH" });

describe("panier : ajout / retrait / total", () => {
  it("ajoute un nouvel article avec quantité 1", () => {
    expect(addToCart([], vip).items).toEqual([{ pkg: vip, quantity: 1 }]);
  });

  it("incrémente la quantité d'un achat unique déjà présent", () => {
    let items: CartItem[] = [];
    items = addToCart(items, vip).items;
    items = addToCart(items, vip).items;
    items = addToCart(items, pet).items;
    expect(items.map((i) => [i.pkg.id, i.quantity])).toEqual([["vip", 2], ["pet", 1]]);
  });

  it("plafonne la quantité à MAX_QUANTITY", () => {
    const items: CartItem[] = [{ pkg: vip, quantity: MAX_QUANTITY }];
    expect(addToCart(items, vip).items[0]?.quantity).toBe(MAX_QUANTITY);
  });

  it("retire un exemplaire puis supprime la ligne à zéro", () => {
    const items: CartItem[] = [{ pkg: vip, quantity: 2 }, { pkg: pet, quantity: 1 }];
    const once = removeFromCart(items, "vip");
    expect(once.find((i) => i.pkg.id === "vip")?.quantity).toBe(1);
    const twice = removeFromCart(once, "vip");
    expect(twice.map((i) => i.pkg.id)).toEqual(["pet"]);
  });

  it("ignore le retrait d'un article absent et ne mute pas l'entrée", () => {
    const items: CartItem[] = [{ pkg: vip, quantity: 1 }];
    expect(removeFromCart(items, "nope")).toEqual(items);
    removeFromCart(items, "vip");
    expect(items[0]?.quantity).toBe(1);
  });

  it("calcule le total estimé en centimes", () => {
    expect(cartTotal([])).toBe(0);
    expect(cartTotal([{ pkg: vip, quantity: 2 }, { pkg: pet, quantity: 3 }])).toBe(2 * 1999 + 3 * 500);
  });
});

describe("panier : règle d'abonnement (acheté seul, quantité 1)", () => {
  it("accepte un abonnement dans un panier vide, en quantité 1", () => {
    const res = addToCart([], sub);
    expect(res.error).toBeUndefined();
    expect(res.items).toEqual([{ pkg: sub, quantity: 1 }]);
  });

  it("garde la quantité à 1 si on rajoute le même abonnement", () => {
    const first = addToCart([], sub).items;
    const again = addToCart(first, sub);
    expect(again.error).toBeUndefined();
    expect(again.items).toEqual([{ pkg: sub, quantity: 1 }]);
  });

  it("refuse un abonnement quand le panier contient d'autres articles", () => {
    const items: CartItem[] = [{ pkg: vip, quantity: 1 }];
    const res = addToCart(items, sub);
    expect(res.error).toMatch(/seul/i);
    expect(res.items).toBe(items);
  });

  it("refuse un achat unique quand le panier contient un abonnement", () => {
    const items = addToCart([], sub).items;
    const res = addToCart(items, vip);
    expect(res.error).toMatch(/abonnement/i);
    expect(res.items).toBe(items);
  });

  it("refuse un second abonnement différent", () => {
    const items = addToCart([], sub).items;
    const res = addToCart(items, sub2);
    expect(res.error).toBeDefined();
    expect(res.items).toBe(items);
  });
});

describe("corps de checkout", () => {
  const base: CheckoutFormInput = {
    storeId: "store_1",
    items: [{ pkg: vip, quantity: 2 }],
    username: "  Tester ",
    idKind: "steamId64",
    playerId: " 76561198000000000 ",
    couponCode: "",
    creatorCode: "",
  };

  it("nettoie les champs et omet les codes vides", () => {
    expect(buildCheckoutBody(base)).toEqual({
      storeId: "store_1",
      player: { username: "Tester", steamId64: "76561198000000000" },
      items: [{ packageId: "vip", quantity: 2 }],
    });
  });

  it("normalise les codes promo et créateur en majuscules", () => {
    const body = buildCheckoutBody({ ...base, couponCode: " welcome10 ", creatorCode: "democreator" });
    expect(body.couponCode).toBe("WELCOME10");
    expect(body.creatorCode).toBe("DEMOCREATOR");
  });

  it("utilise le bon champ d'identifiant selon le type choisi", () => {
    expect(buildCheckoutBody({ ...base, idKind: "uuid", playerId: "abc" }).player).toEqual({ username: "Tester", uuid: "abc" });
  });
});

describe("clé d'idempotence", () => {
  const base: CheckoutFormInput = {
    storeId: "s",
    items: [{ pkg: vip, quantity: 1 }],
    username: "Tester",
    idKind: "steamId64",
    playerId: "76561198000000000",
    couponCode: "",
    creatorCode: "",
  };
  let n = 0;
  const gen = () => `key-${++n}`;

  it("génère une clé à la première tentative", () => {
    n = 0;
    const a = resolveIdempotencyKey(null, buildCheckoutBody(base), gen);
    expect(a.key).toBe("key-1");
  });

  it("réutilise la même clé pour un contenu identique (double-clic, retry)", () => {
    n = 0;
    const a = resolveIdempotencyKey(null, buildCheckoutBody(base), gen);
    const b = resolveIdempotencyKey(a, buildCheckoutBody({ ...base }), gen);
    expect(b.key).toBe(a.key);
    expect(n).toBe(1);
  });

  it("réutilise la clé malgré des espaces ou une casse différente dans les codes", () => {
    n = 0;
    const a = resolveIdempotencyKey(null, buildCheckoutBody({ ...base, couponCode: "WELCOME10" }), gen);
    const b = resolveIdempotencyKey(a, buildCheckoutBody({ ...base, couponCode: " welcome10 " }), gen);
    expect(b.key).toBe(a.key);
  });

  it.each([
    ["quantité", { items: [{ pkg: vip, quantity: 2 }] }],
    ["article", { items: [{ pkg: pet, quantity: 1 }] }],
    ["code promo", { couponCode: "WELCOME10" }],
    ["code créateur", { creatorCode: "DEMOCREATOR" }],
    ["identifiant joueur", { playerId: "76561198000000001" }],
    ["pseudo", { username: "Autre" }],
  ] as [string, Partial<CheckoutFormInput>][])("régénère la clé quand le %s change", (_label, change) => {
    n = 0;
    const a = resolveIdempotencyKey(null, buildCheckoutBody(base), gen);
    const b = resolveIdempotencyKey(a, buildCheckoutBody({ ...base, ...change }), gen);
    expect(b.key).not.toBe(a.key);
    expect(b.fingerprint).not.toBe(a.fingerprint);
  });

  it("par défaut produit des UUID uniques", () => {
    const a = resolveIdempotencyKey(null, buildCheckoutBody(base));
    const b = resolveIdempotencyKey(null, buildCheckoutBody(base));
    expect(a.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.key).not.toBe(b.key);
  });
});
