"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Check, Field, Input, Notice, Select, cx } from "@/components/ui/kit";
import { buildCheckoutBody, cartTotal, resolveIdempotencyKey, type IdempotencyAttempt, type IdKind } from "./cart";
import { formatPrice, recurrenceLabel } from "./format";
import type { CartItem } from "./types";

const IDS: Record<IdKind, { label: string; placeholder: string; help: string }> = {
  steamId64: { label: "SteamID64 (GMod, Rust)", placeholder: "76561198000000000", help: "17 chiffres, visibles sur votre profil Steam." },
  license: { label: "Licence Rockstar (FiveM)", placeholder: "license:0123…", help: "Visible dans la console F8, ou demandez au staff." },
  uuid: { label: "UUID (Minecraft)", placeholder: "069a79f4-44e9-4726-a5be-fca90e38aaf5", help: "Identifiant de votre compte Minecraft." },
};
const METHODS: Record<string, string> = { STRIPE: "Carte (Stripe)", PAYPAL: "PayPal", CRYPTO: "Crypto", WALLET: "Solde wallet" };

const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <fieldset className="space-y-3 border-t border-line px-4 py-4 first:border-0">
    <legend className="sr-only">{title}</legend>
    <p aria-hidden className="flex items-baseline gap-2 font-heading text-sm font-bold">
      <span className="font-mono text-xs text-accent">{n}</span> {title}
    </p>
    {children}
  </fieldset>
);

export function Checkout({ storeId, gateways, items, cartError, onAdd, onRemove }: {
  storeId: string;
  gateways: string[];
  items: CartItem[];
  cartError: string | null;
  onAdd: (item: CartItem) => void;
  onRemove: (packageId: string) => void;
}) {
  const [username, setUsername] = useState("");
  const [idKind, setIdKind] = useState<IdKind>("steamId64");
  const [playerId, setPlayerId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [creatorCode, setCreatorCode] = useState("");
  const [isGift, setIsGift] = useState(false);
  const [giftName, setGiftName] = useState("");
  const [giftId, setGiftId] = useState("");
  const [method, setMethod] = useState(gateways[0] ?? "WALLET");
  const [walletToken, setWalletToken] = useState("");
  const [balance, setBalance] = useState<{ cents: number; currency: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const lastAttempt = useRef<IdempotencyAttempt | null>(null);

  // Lien ouvert depuis le jeu (#wallet=<jeton>) : pré-remplit le joueur. Le fragment n'est jamais envoyé au serveur.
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

  // Le wallet ne paie ni abonnement ni recharge ; une recharge ne s'offre pas.
  const methods = [...gateways, ...(items.some((i) => i.pkg.type !== "ONE_TIME") ? [] : ["WALLET"])];
  const giftable = !items.some((i) => i.pkg.type === "WALLET_TOPUP");
  const selected = methods.includes(method) ? method : (methods[0] ?? "");
  const currency = items[0]?.pkg.currency ?? "EUR";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || items.length === 0 || !selected) return;
    setErrors([]);
    const body = buildCheckoutBody({
      storeId, items, username, idKind, playerId, couponCode, creatorCode, gateway: selected, walletToken,
      gift: isGift && giftable ? { username: giftName, playerId: giftId } : undefined,
    });
    // Même contenu = même clé : un double-clic ne crée pas deux commandes.
    const attempt = resolveIdempotencyKey(lastAttempt.current, body);
    lastAttempt.current = attempt;
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, idempotencyKey: attempt.key }),
      });
      const data = (await res.json().catch(() => ({}))) as { paymentUrl?: string; message?: string; issues?: { path: (string | number)[]; message: string }[] };
      if (res.ok && data.paymentUrl) {
        window.location.assign(data.paymentUrl);
        return;
      }
      setErrors(data.issues?.length ? data.issues.map((i) => `${i.path.join(".") || "requête"} : ${i.message}`) : [data.message ?? "Le paiement n'a pas pu être lancé."]);
    } catch {
      setErrors(["Impossible de joindre le serveur."]);
    }
    setLoading(false);
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-line bg-panel">
      <Step n={1} title="Panier">
        {items.length === 0 ? (
          <p className="text-sm text-dim">Ajoutez un pack pour commencer.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((i) => (
              <li key={i.pkg.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{i.pkg.name}</p>
                  <p className="font-mono text-xs text-dim">{formatPrice(i.pkg.priceCents, i.pkg.currency)} {recurrenceLabel(i.pkg)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1 font-mono text-sm">
                  <Button size="sm" className="w-8" aria-label={`Retirer ${i.pkg.name}`} onClick={() => onRemove(i.pkg.id)}>−</Button>
                  <span className="w-6 text-center">{i.quantity}</span>
                  <Button size="sm" className="w-8" aria-label={`Ajouter ${i.pkg.name}`} disabled={i.pkg.type === "SUBSCRIPTION"} onClick={() => onAdd(i)}>+</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {cartError && <Notice tone="amber">{cartError}</Notice>}
      </Step>

      <Step n={2} title="Joueur">
        <Field label="Pseudo en jeu">
          <Input required maxLength={32} value={username} onChange={(e) => setUsername(e.target.value)} />
        </Field>
        <Field label="Type d'identifiant">
          <Select value={idKind} onChange={(e) => setIdKind(e.target.value as IdKind)}>
            {Object.entries(IDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <Field label="Identifiant" hint={IDS[idKind].help}>
          <Input required value={playerId} onChange={(e) => setPlayerId(e.target.value)} placeholder={IDS[idKind].placeholder} className="font-mono" />
        </Field>
        {giftable && <Check label="Offrir à un autre joueur" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />}
        {giftable && isGift && (
          <div className="space-y-3 border-l-2 border-amber pl-3">
            <Field label="Pseudo du destinataire">
              <Input required maxLength={32} value={giftName} onChange={(e) => setGiftName(e.target.value)} />
            </Field>
            <Field label="Identifiant du destinataire" hint="Même type que le vôtre. La livraison ira à ce joueur.">
              <Input required value={giftId} onChange={(e) => setGiftId(e.target.value)} placeholder={IDS[idKind].placeholder} className="font-mono" />
            </Field>
          </div>
        )}
      </Step>

      <Step n={3} title="Paiement">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Code promo">
            <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="font-mono uppercase" />
          </Field>
          <Field label="Code créateur">
            <Input value={creatorCode} onChange={(e) => setCreatorCode(e.target.value.toUpperCase())} className="font-mono uppercase" />
          </Field>
        </div>
        {methods.length === 0 && <p className="text-sm text-dim">Aucun moyen de paiement disponible.</p>}
        <div className="grid grid-cols-2 gap-2">
          {methods.map((m) => (
            <label key={m} className={cx("cursor-pointer rounded-md border px-3 py-2 text-center text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-accent", selected === m ? "border-accent bg-raised" : "border-edge text-dim")}>
              <input type="radio" name="gateway" className="sr-only" checked={selected === m} onChange={() => setMethod(m)} />
              {METHODS[m] ?? m}
            </label>
          ))}
        </div>
        {selected === "WALLET" && (
          <Field label="Jeton wallet (tapez !boutique en jeu)" hint={balance ? `Solde : ${formatPrice(balance.cents, balance.currency)}` : undefined}>
            <Input required value={walletToken} onChange={(e) => setWalletToken(e.target.value)} className="font-mono" />
          </Field>
        )}
        {errors.length > 0 && <Notice>{errors.map((m) => <p key={m}>{m}</p>)}</Notice>}
      </Step>

      <div className="space-y-3 border-t border-line p-4">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-dim">Total avant remise</span>
          <span className="font-mono text-xl font-semibold">{formatPrice(cartTotal(items), currency)}</span>
        </p>
        <Button type="submit" variant="solid" className="w-full" disabled={loading || items.length === 0 || !selected}>
          {loading ? "Paiement en cours…" : selected === "WALLET" ? "Payer avec mon solde" : `Payer avec ${METHODS[selected] ?? "…"}`}
        </Button>
      </div>
    </form>
  );
}
