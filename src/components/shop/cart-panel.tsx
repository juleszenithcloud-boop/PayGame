"use client";

import { useRef, useState } from "react";
import { cartTotal } from "./cart";
import { formatPrice, recurrenceLabel } from "./format";
import type { CartItem } from "./types";

type IdKind = "steamId64" | "license" | "uuid";

const ID_FIELDS: Record<IdKind, { label: string; placeholder: string }> = {
  steamId64: { label: "SteamID64 (GMod, Rust)", placeholder: "76561198000000000" },
  license: { label: "Licence Rockstar (FiveM)", placeholder: "license:0123…" },
  uuid: { label: "UUID (Minecraft)", placeholder: "069a79f4-44e9-4726-a5be-fca90e38aaf5" },
};

const inputClass =
  "w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

interface ApiIssue {
  path: (string | number)[];
  message: string;
}

export function CartPanel({
  storeId,
  items,
  cartError,
  onAdd,
  onRemove,
  onClear,
}: {
  storeId: string;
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

  // La clé d'idempotence change dès que le contenu de la commande change :
  // un double-clic ou un retry réutilise la même commande, une modification en crée une nouvelle.
  const lastAttempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const total = cartTotal(items);
  const currency = items[0]?.pkg.currency ?? "EUR";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || items.length === 0) return;
    setErrors([]);

    const body = {
      storeId,
      player: { username: username.trim(), [idKind]: playerId.trim() },
      items: items.map((i) => ({ packageId: i.pkg.id, quantity: i.quantity })),
      ...(couponCode.trim() ? { couponCode: couponCode.trim().toUpperCase() } : {}),
      ...(creatorCode.trim() ? { creatorCode: creatorCode.trim().toUpperCase() } : {}),
    };
    const fingerprint = JSON.stringify(body);
    if (lastAttempt.current?.fingerprint !== fingerprint) {
      lastAttempt.current = { fingerprint, key: crypto.randomUUID() };
    }

    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, idempotencyKey: lastAttempt.current.key }),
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
          disabled={loading || items.length === 0}
          className="w-full rounded-md bg-secondary px-4 py-3 font-heading text-sm font-bold text-secondary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Redirection vers le paiement…" : "Payer avec Stripe"}
        </button>
      </form>
    </aside>
  );
}
