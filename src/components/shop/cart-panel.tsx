"use client";

import { useEffect, useRef, useState } from "react";
import { Bitcoin, ChevronDown, CircleAlert, CircleDollarSign, CreditCard, Gift, Loader2, Lock, Minus, Plus, ShoppingBag, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select } from "@/components/ui/input";
import { buildCheckoutBody, cartTotal, resolveIdempotencyKey, type IdempotencyAttempt, type IdKind } from "./cart";
import { formatPrice, recurrenceLabel } from "./format";
import type { CartItem } from "./types";

const ID_FIELDS: Record<IdKind, { label: string; placeholder: string }> = {
  steamId64: { label: "SteamID64 (GMod, Rust)", placeholder: "76561198000000000" },
  license: { label: "Licence Rockstar (FiveM)", placeholder: "license:0123…" },
  uuid: { label: "UUID (Minecraft)", placeholder: "069a79f4-44e9-4726-a5be-fca90e38aaf5" },
};

const METHOD_LABEL: Record<string, string> = { STRIPE: "Carte (Stripe)", PAYPAL: "PayPal", CRYPTO: "Crypto", WALLET: "Solde wallet" };

const METHOD_ICON = { STRIPE: CreditCard, PAYPAL: CircleDollarSign, CRYPTO: Bitcoin, WALLET: Wallet } as const;

interface ApiIssue {
  path: (string | number)[];
  message: string;
}

export function CartPanel({
  storeId,
  gateways,
  items,
  cartError,
  onAdd,
  onRemove,
  onClear,
}: {
  storeId: string;
  gateways: string[];
  items: CartItem[];
  cartError: string | null;
  onAdd: (item: CartItem) => void;
  onRemove: (packageId: string) => void;
  onClear: () => void;
}) {
  const [username, setUsername] = useState("");
  const [idKind, setIdKind] = useState<IdKind>("steamId64");
  const [playerId, setPlayerId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [creatorCode, setCreatorCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [isGift, setIsGift] = useState(false);
  const [giftName, setGiftName] = useState("");
  const [giftId, setGiftId] = useState("");
  const [method, setMethod] = useState(gateways[0] ?? "WALLET");
  const [walletToken, setWalletToken] = useState("");
  const [balance, setBalance] = useState<{ cents: number; currency: string } | null>(null);

  // Lien ouvert depuis le jeu (#wallet=<jeton>) : pré-remplit le joueur et affiche son solde.
  // Le fragment n'est jamais envoyé au serveur ni journalisé.
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("wallet");
    if (!token) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setWalletToken(token);
    fetch("/api/wallet/balance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { balanceCents: number; currency: string; player: { username: string } & Partial<Record<IdKind, string | null>> };
        setBalance({ cents: data.balanceCents, currency: data.currency });
        setUsername(data.player.username);
        const kind = (["steamId64", "license", "uuid"] as const).find((k) => data.player[k]);
        if (kind) {
          setIdKind(kind);
          setPlayerId(data.player[kind]!);
        }
      })
      .catch(() => undefined);
  }, []);

  // Le wallet ne paie ni abonnement ni recharge.
  const walletAllowed = !items.some((i) => i.pkg.type !== "ONE_TIME");
  const methods = [...gateways, ...(walletAllowed ? ["WALLET"] : [])];
  const giftable = !items.some((i) => i.pkg.type === "WALLET_TOPUP");
  const selected = methods.includes(method) ? method : (methods[0] ?? "");

  // La clé d'idempotence change dès que le contenu de la commande change :
  // un double-clic ou un retry réutilise la même commande, une modification en crée une nouvelle.
  const lastAttempt = useRef<IdempotencyAttempt | null>(null);

  const total = cartTotal(items);
  const currency = items[0]?.pkg.currency ?? "EUR";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || items.length === 0 || !selected) return;
    setErrors([]);

    const body = buildCheckoutBody({ storeId, items, username, idKind, playerId, couponCode, creatorCode, gateway: selected, walletToken, gift: isGift && giftable ? { username: giftName, playerId: giftId } : undefined });
    const attempt = resolveIdempotencyKey(lastAttempt.current, body);
    lastAttempt.current = attempt;

    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, idempotencyKey: attempt.key }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        paymentUrl?: string;
        message?: string;
        error?: string;
        issues?: ApiIssue[];
      };
      if (res.ok && data.paymentUrl) {
        window.location.assign(data.paymentUrl);
        return; // on laisse l'état « chargement » pendant la redirection
      }
      if (data.issues?.length) {
        setErrors(data.issues.map((i) => `${i.path.join(".") || "requête"} : ${i.message}`));
      } else {
        setErrors([data.message ?? "Le paiement n'a pas pu être lancé. Réessayez dans un instant."]);
      }
    } catch {
      setErrors(["Impossible de joindre le serveur. Vérifiez votre connexion."]);
    }
    setLoading(false);
  }

  const ID_HELP: Record<IdKind, string> = {
    steamId64: "17 chiffres, visibles sur votre profil Steam (ou via steamid.io).",
    license: "Commence par « license: ». Visible dans la console F8 ou demandée au staff.",
    uuid: "Identifiant de votre compte Minecraft (ex. via namemc.com).",
  };

  return (
    <aside className="surface-glow rounded-2xl border border-border bg-card/90 backdrop-blur lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-accent">
          <ShoppingBag className="size-5 text-primary" aria-hidden /> Panier
        </h2>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <Trash2 /> Vider
          </Button>
        )}
      </div>

      <div className="space-y-4 p-5">
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center">
            <ShoppingBag className="mx-auto size-6 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-sm text-muted-foreground">Votre panier est vide. Ajoutez un pack pour commencer.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((i) => (
              <li key={i.pkg.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-accent">{i.pkg.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {formatPrice(i.pkg.priceCents, i.pkg.currency)} {recurrenceLabel(i.pkg)}
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-border p-0.5 font-mono text-sm">
                  <Button variant="ghost" size="icon" className="size-7" aria-label={`Retirer ${i.pkg.name}`} onClick={() => onRemove(i.pkg.id)}><Minus /></Button>
                  <span className="w-6 text-center">{i.quantity}</span>
                  <Button variant="ghost" size="icon" className="size-7" aria-label={`Ajouter ${i.pkg.name}`} disabled={i.pkg.type === "SUBSCRIPTION"} onClick={() => onAdd(i)}><Plus /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {cartError && (
          <p role="alert" className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {cartError}
          </p>
        )}

        <form onSubmit={submit} className="space-y-4 border-t border-border pt-4">
          <div>
            <Label htmlFor="username">Pseudo en jeu</Label>
            <Input id="username" required maxLength={32} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Votre pseudo" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="idKind" className="mb-0">Identifiant joueur</Label>
            <Select id="idKind" value={idKind} onChange={(e) => setIdKind(e.target.value as IdKind)}>
              {Object.entries(ID_FIELDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
            <Input aria-label="Identifiant joueur" required value={playerId} onChange={(e) => setPlayerId(e.target.value)} placeholder={ID_FIELDS[idKind].placeholder} className="font-mono" />
            <p className="text-xs text-muted-foreground">{ID_HELP[idKind]}</p>
          </div>

          {giftable && (
            <div className={`rounded-lg border p-3 transition-colors ${isGift ? "border-amber-500/30 bg-amber-500/10" : "border-border"}`}>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-accent">
                <Checkbox checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />
                <Gift className="size-4 text-secondary" aria-hidden /> Offrir à un autre joueur
              </label>
              {isGift && (
                <div className="mt-3 space-y-2">
                  <Input aria-label="Pseudo du destinataire" required maxLength={32} value={giftName} onChange={(e) => setGiftName(e.target.value)} placeholder="Pseudo du destinataire" />
                  <Input aria-label="Identifiant du destinataire" required value={giftId} onChange={(e) => setGiftId(e.target.value)} placeholder={ID_FIELDS[idKind].placeholder} className="font-mono" />
                  <p className="text-xs text-amber-300">Même type d'identifiant que le vôtre. La livraison ira à ce joueur.</p>
                </div>
              )}
            </div>
          )}

          <details className="group rounded-lg border border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-semibold text-accent">
              J'ai un code promo ou créateur
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
              <div>
                <Label htmlFor="coupon">Code promo</Label>
                <Input id="coupon" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className="font-mono uppercase" />
              </div>
              <div>
                <Label htmlFor="creator">Code créateur</Label>
                <Input id="creator" value={creatorCode} onChange={(e) => setCreatorCode(e.target.value.toUpperCase())} placeholder="PSEUDO" className="font-mono uppercase" />
              </div>
            </div>
          </details>

          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-accent">Moyen de paiement</legend>
            {methods.length === 0 && <p className="text-sm text-muted-foreground">Aucun moyen de paiement disponible.</p>}
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => {
                const Icon = METHOD_ICON[m as keyof typeof METHOD_ICON] ?? CreditCard;
                return (
                  <label
                    key={m}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${selected === m ? "border-primary bg-primary/15 text-white shadow-glow" : "border-border hover:bg-muted"}`}
                  >
                    <input type="radio" name="gateway" value={m} checked={selected === m} onChange={() => setMethod(m)} className="sr-only" />
                    <Icon className="size-4" aria-hidden />
                    {METHOD_LABEL[m] ?? m}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {selected === "WALLET" && (
            <div>
              <Label htmlFor="wtoken">Jeton wallet (tapez !boutique en jeu)</Label>
              <Input id="wtoken" required value={walletToken} onChange={(e) => setWalletToken(e.target.value)} className="font-mono" />
              {balance && <p className="mt-1 font-mono text-xs text-primary">Solde : {formatPrice(balance.cents, balance.currency)}</p>}
            </div>
          )}

          {errors.length > 0 && (
            <ul role="alert" className="space-y-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {errors.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          <div className="rounded-xl border border-border bg-black/30 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-accent">Total estimé</span>
              <span className="font-mono text-3xl font-bold text-accent">{formatPrice(total, currency)}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Les remises éventuelles sont appliquées au moment du paiement.</p>
          </div>

          <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={loading || items.length === 0 || !selected}>
            {loading ? <Loader2 className="animate-spin" /> : <Lock />}
            {loading ? "Paiement en cours…" : selected === "WALLET" ? "Payer avec mon solde" : `Payer avec ${METHOD_LABEL[selected] ?? "…"}`}
          </Button>
        </form>
      </div>
    </aside>
  );
}
