"use client";

import { useEffect, useRef, useState } from "react";
import { buildCheckoutBody, cartTotal, resolveIdempotencyKey, type IdempotencyAttempt, type IdKind } from "./cart";
import { formatPrice, recurrenceLabel } from "./format";
import type { CartItem } from "./types";

const ID_FIELDS: Record<IdKind, { label: string; placeholder: string }> = {
  steamId64: { label: "SteamID64 (GMod, Rust)", placeholder: "76561198000000000" },
  license: { label: "Licence Rockstar (FiveM)", placeholder: "license:0123…" },
  uuid: { label: "UUID (Minecraft)", placeholder: "069a79f4-44e9-4726-a5be-fca90e38aaf5" },
};

const METHOD_LABEL: Record<string, string> = { STRIPE: "Carte (Stripe)", PAYPAL: "PayPal", CRYPTO: "Crypto", WALLET: "Solde wallet" };

const inputClass =
  "w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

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

  return (
    <aside className="rounded-lg border-2 border-accent bg-card p-5 lg:sticky lg:top-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-heading text-xl font-bold text-accent">Panier</h2>
        {items.length > 0 && (
          <button type="button" onClick={onClear} className="text-xs text-muted-foreground underline hover:text-foreground">
            Vider
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-md bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          Votre panier est vide. Ajoutez un pack pour commencer.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.pkg.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-semibold">{i.pkg.name}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {formatPrice(i.pkg.priceCents, i.pkg.currency)} {recurrenceLabel(i.pkg)}
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-sm">
                <button type="button" aria-label={`Retirer ${i.pkg.name}`} onClick={() => onRemove(i.pkg.id)} className="h-7 w-7 rounded-md border border-border hover:bg-muted">
                  −
                </button>
                <span className="w-6 text-center">{i.quantity}</span>
                <button
                  type="button"
                  aria-label={`Ajouter ${i.pkg.name}`}
                  disabled={i.pkg.type === "SUBSCRIPTION"}
                  onClick={() => onAdd(i)}
                  className="h-7 w-7 rounded-md border border-border hover:bg-muted disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {cartError && (
        <p role="alert" className="mt-3 border-l-4 border-secondary bg-muted px-3 py-2 text-sm">
          {cartError}
        </p>
      )}

      <form onSubmit={submit} className="mt-5 space-y-3">
        <div>
          <label htmlFor="username" className="mb-1 block text-xs font-medium">Pseudo en jeu</label>
          <input id="username" required maxLength={32} value={username} onChange={(e) => setUsername(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="idKind" className="mb-1 block text-xs font-medium">Identifiant joueur</label>
          <select id="idKind" value={idKind} onChange={(e) => setIdKind(e.target.value as IdKind)} className={`${inputClass} mb-2`}>
            {Object.entries(ID_FIELDS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <input
            aria-label="Identifiant joueur"
            required
            value={playerId}
            onChange={(e) => setPlayerId(e.target.value)}
            placeholder={ID_FIELDS[idKind].placeholder}
            className={`${inputClass} font-mono`}
          />
        </div>
        {giftable && (
          <div className="rounded-md border border-dashed border-secondary p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />
              Offrir à un autre joueur
            </label>
            {isGift && (
              <div className="mt-3 space-y-2">
                <input aria-label="Pseudo du destinataire" required maxLength={32} value={giftName} onChange={(e) => setGiftName(e.target.value)} placeholder="Pseudo du destinataire" className={inputClass} />
                <input aria-label="Identifiant du destinataire" required value={giftId} onChange={(e) => setGiftId(e.target.value)} placeholder={ID_FIELDS[idKind].placeholder} className={`${inputClass} font-mono`} />
                <p className="text-xs text-muted-foreground">Même type d'identifiant que le vôtre. La livraison ira à ce joueur.</p>
              </div>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="coupon" className="mb-1 block text-xs font-medium">Code promo</label>
            <input id="coupon" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className={`${inputClass} font-mono uppercase`} />
          </div>
          <div>
            <label htmlFor="creator" className="mb-1 block text-xs font-medium">Code créateur</label>
            <input id="creator" value={creatorCode} onChange={(e) => setCreatorCode(e.target.value.toUpperCase())} placeholder="DEMOCREATOR" className={`${inputClass} font-mono uppercase`} />
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 text-xs font-medium">Moyen de paiement</legend>
          {methods.length === 0 && <p className="text-sm text-muted-foreground">Aucun moyen de paiement disponible.</p>}
          <div className="flex flex-wrap gap-2">
            {methods.map((m) => (
              <label
                key={m}
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm ${selected === m ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
              >
                <input type="radio" name="gateway" value={m} checked={selected === m} onChange={() => setMethod(m)} className="sr-only" />
                {METHOD_LABEL[m] ?? m}
              </label>
            ))}
          </div>
        </fieldset>

        {selected === "WALLET" && (
          <div>
            <label htmlFor="wtoken" className="mb-1 block text-xs font-medium">Jeton wallet (tapez !boutique en jeu)</label>
            <input id="wtoken" required value={walletToken} onChange={(e) => setWalletToken(e.target.value)} className={`${inputClass} font-mono`} />
            {balance && <p className="mt-1 font-mono text-xs text-primary">Solde : {formatPrice(balance.cents, balance.currency)}</p>}
          </div>
        )}

        {errors.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errors.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}

        <div className="flex items-baseline justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">Total estimé</span>
          <span className="font-mono text-xl font-semibold">{formatPrice(total, currency)}</span>
        </div>
        <p className="text-xs text-muted-foreground">Les remises éventuelles sont appliquées au moment du paiement.</p>

        <button
          type="submit"
          disabled={loading || items.length === 0 || !selected}
          className="w-full rounded-md bg-secondary px-4 py-3 font-heading text-sm font-bold text-secondary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Paiement en cours…" : selected === "WALLET" ? "Payer avec mon solde" : `Payer avec ${METHOD_LABEL[selected] ?? "…"}`}
        </button>
      </form>
    </aside>
  );
}
