"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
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
const STEPS = ["Panier", "Joueur", "Paiement"];

interface Props {
  storeId: string;
  /** La boutique envoie des e-mails : on propose de laisser une adresse. */
  emailEnabled?: boolean;
  gateways: string[];
  items: CartItem[];
  cartError: string | null;
  onAdd: (item: CartItem) => void;
  onRemove: (packageId: string) => void;
}

/**
 * Panier en panneau latéral, une étape à la fois. Le <dialog> reste monté :
 * la saisie est conservée quand on le ferme.
 */
export const CartSheet = forwardRef<HTMLDialogElement, Props>(function CartSheet({ storeId, emailEnabled, gateways, items, cartError, onAdd, onRemove }, ref) {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [idKind, setIdKind] = useState<IdKind>("steamId64");
  const [playerId, setPlayerId] = useState("");
  const [email, setEmail] = useState("");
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
  const total = formatPrice(cartTotal(items), items[0]?.pkg.currency ?? "EUR");
  const current = items.length === 0 ? 0 : step;

  async function pay() {
    if (loading || !selected) return;
    setErrors([]);
    const body = buildCheckoutBody({
      storeId, items, username, idKind, playerId, email, couponCode, creatorCode, gateway: selected, walletToken,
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

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (current < 2) setStep(current + 1);
    else void pay();
  }

  const close = (e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.closest("dialog")?.close();

  return (
    <dialog ref={ref} aria-label="Panier" className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-md flex-col border-l border-edge bg-panel p-0 text-ink backdrop:bg-ink/50 open:flex">
      <header className="shrink-0 border-b border-line px-5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Votre panier</h2>
          <Button size="sm" onClick={close}>Fermer</Button>
        </div>
        <ol className="mt-4 grid grid-cols-3">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                disabled={i >= current}
                aria-current={i === current ? "step" : undefined}
                onClick={() => setStep(i)}
                className={cx("w-full border-b-2 pb-2 text-left text-sm", i === current ? "border-accent" : i < current ? "border-edge text-dim hover:text-ink" : "border-line text-dim/60")}
              >
                <span className="mr-1.5 font-mono text-xs">{i + 1}</span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      </header>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="font-medium">Votre panier est vide</p>
          <p className="text-sm text-dim">Ajoutez un pack depuis le catalogue pour continuer.</p>
          <Button variant="solid" onClick={close}>Voir les packs</Button>
        </div>
      ) : (
        <form key={current} onSubmit={next} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            {cartError && <Notice tone="amber">{cartError}</Notice>}

            {current === 0 && (
              <ul className="divide-y divide-line">
                {items.map((i) => (
                  <li key={i.pkg.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{i.pkg.name}</p>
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

            {current === 1 && (
              <>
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
                {emailEnabled && (
                  <Field label="E-mail (facultatif)" hint="Pour recevoir la confirmation et la livraison par e-mail.">
                    <Input type="email" maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </Field>
                )}
                {giftable && <Check label="Offrir à un autre joueur" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />}
                {giftable && isGift && (
                  <div className="space-y-4 border-l-2 border-amber pl-3">
                    <Field label="Pseudo du destinataire">
                      <Input required maxLength={32} value={giftName} onChange={(e) => setGiftName(e.target.value)} />
                    </Field>
                    <Field label="Identifiant du destinataire" hint="Même type que le vôtre. La livraison ira à ce joueur.">
                      <Input required value={giftId} onChange={(e) => setGiftId(e.target.value)} placeholder={IDS[idKind].placeholder} className="font-mono" />
                    </Field>
                  </div>
                )}
              </>
            )}

            {current === 2 && (
              <>
                <p className="text-sm text-dim">
                  Pour <span className="text-ink">{isGift && giftable ? giftName : username}</span>
                  {isGift && giftable && " (cadeau)"}
                </p>
                <fieldset>
                  <legend className="mb-1.5 text-[13px] text-dim">Moyen de paiement</legend>
                  {methods.length === 0 && <p className="text-sm">Aucun moyen de paiement disponible.</p>}
                  <div className="space-y-2">
                    {methods.map((m) => (
                      <label key={m} className={cx("flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm", selected === m ? "border-accent bg-raised" : "border-line")}>
                        <input type="radio" name="gateway" className="accent-[#ff1e8a]" checked={selected === m} onChange={() => setMethod(m)} />
                        {METHODS[m] ?? m}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {selected === "WALLET" && (
                  <Field label="Jeton wallet (tapez !boutique en jeu)" hint={balance ? `Solde : ${formatPrice(balance.cents, balance.currency)}` : undefined}>
                    <Input required value={walletToken} onChange={(e) => setWalletToken(e.target.value)} className="font-mono" />
                  </Field>
                )}
                <details className="rounded-md border border-line">
                  <summary className="cursor-pointer px-3 py-2.5 text-sm">Code promo ou créateur</summary>
                  <div className="grid grid-cols-2 gap-2 border-t border-line p-3">
                    <Field label="Code promo">
                      <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="font-mono uppercase" />
                    </Field>
                    <Field label="Code créateur">
                      <Input value={creatorCode} onChange={(e) => setCreatorCode(e.target.value.toUpperCase())} className="font-mono uppercase" />
                    </Field>
                  </div>
                </details>
                {errors.length > 0 && <Notice>{errors.map((m) => <p key={m}>{m}</p>)}</Notice>}
              </>
            )}
          </div>

          <footer className="shrink-0 space-y-3 border-t border-line p-5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-dim">Total avant remise</span>
              <span className="font-mono text-xl font-semibold">{total}</span>
            </p>
            <Button type="submit" variant="solid" className="w-full" disabled={loading || (current === 2 && !selected)}>
              {current === 0 ? "Continuer" : current === 1 ? "Choisir le paiement" : loading ? "Paiement en cours…" : "Payer"}
            </Button>
          </footer>
        </form>
      )}
    </dialog>
  );
});
