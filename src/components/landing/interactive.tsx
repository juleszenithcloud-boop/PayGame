"use client";

import Link from "next/link";
import { useState } from "react";
import { Brand, Button, Field, Input, Select, btn, cx } from "@/components/ui/kit";
import { CURRENCIES, DEMO_SHOP, GAMES, GAME_IDS, formatPrice, slugify, type Currency, type ShopDraft } from "./data";
import { Storefront } from "./storefront";

const LINKS = [
  ["#fonctionnement", "Fonctionnement"],
  ["#fonctionnalites", "Fonctionnalités"],
  ["#connecteurs", "Jeux & connecteurs"],
  ["#apercu", "Aperçu boutique"],
];

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex min-h-[4.5rem] max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/"><Brand /></Link>
        <nav
          id="nav"
          aria-label="Principale"
          className={cx(
            "absolute inset-x-0 top-full flex-col gap-4 border-b border-line bg-bg p-5 lg:static lg:flex lg:flex-row lg:gap-6 lg:border-0 lg:p-0",
            open ? "flex" : "hidden",
          )}
        >
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="text-sm font-semibold text-dim hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex gap-2">
          <Link href="/admin/login" className={btn()}>Connexion</Link>
          <a href="#creer" className={cx(btn("solid"), "max-sm:hidden")}>Créer ma boutique</a>
          <Button className="lg:hidden" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</Button>
        </div>
      </div>
    </header>
  );
}

/** Configurateur d'aperçu : rien n'est envoyé ni enregistré, la vraie création se fait dans l'admin. */
export function Onboarding() {
  const [done, setDone] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [shop, setShop] = useState<ShopDraft>({ name: "", slug: "", game: "gmod", currency: "EUR" });
  const update = (patch: Partial<ShopDraft>) => setShop((s) => ({ ...s, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const slug = slugify(shop.slug);
    const name = shop.name.trim();
    if (!slug || !name) return;
    update({ slug, name });
    setDone(true);
  }

  return (
    <section id="creer" className="scroll-mt-20 bg-raised py-16">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-3xl font-extrabold">Imaginez votre boutique</h2>
        <p className="mb-8 mt-3 max-w-xl text-lg text-dim">
          L'aperçu se met à jour pendant que vous tapez. Rien n'est envoyé : la boutique se crée ensuite dans votre administration.
        </p>
        <div className="grid items-start gap-8 md:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-line bg-bg p-6">
            {done ? (
              <div className="space-y-4" role="status">
                <h3 className="text-lg font-bold">Votre aperçu est prêt</h3>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
                  <dt className="text-dim">Boutique</dt><dd className="break-words">{shop.name}</dd>
                  <dt className="text-dim">Slug</dt><dd className="break-all font-mono">{shop.slug}</dd>
                  <dt className="text-dim">Jeu</dt><dd>{GAMES[shop.game].label}</dd>
                  <dt className="text-dim">Devise</dt><dd className="font-mono">{shop.currency}</dd>
                </dl>
                <p className="text-sm text-dim">Reprenez ce nom et ce slug dans l'administration, puis installez le connecteur {GAMES[shop.game].label}.</p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/admin" className={btn("solid")}>Ouvrir l'administration</Link>
                  <Button onClick={() => setDone(false)}>Modifier</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <Field label="Nom de la boutique">
                  <Input
                    required
                    maxLength={40}
                    placeholder="Nova Roleplay"
                    value={shop.name}
                    onChange={(e) => update(slugEdited ? { name: e.target.value } : { name: e.target.value, slug: slugify(e.target.value) })}
                  />
                </Field>
                <Field label="Adresse (slug)">
                  <Input
                    required
                    maxLength={32}
                    placeholder="nova-rp"
                    className="font-mono"
                    value={shop.slug}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setSlugEdited(raw !== "");
                      // Conserve le tiret final pendant la saisie.
                      const slug = slugify(raw);
                      update({ slug: slug && /[^a-z0-9]$/i.test(raw) ? `${slug}-` : slug });
                    }}
                  />
                </Field>
                <fieldset>
                  <legend className="mb-1.5 text-[13px] text-dim">Jeu principal</legend>
                  <div className="flex flex-wrap gap-2">
                    {GAME_IDS.map((id) => (
                      <label key={id} className={cx("flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold", shop.game === id ? "border-accent bg-soft" : "border-edge")}>
                        <input type="radio" name="game" className="accent-[#e5146f]" checked={shop.game === id} onChange={() => update({ game: id })} />
                        {GAMES[id].label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field label="Devise">
                  <Select value={shop.currency} onChange={(e) => update({ currency: e.target.value as Currency })}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
                <Button type="submit" variant="solid">Valider l'aperçu</Button>
              </form>
            )}
          </div>
          <Storefront shop={shop} />
        </div>
      </div>
    </section>
  );
}

const ORDERS = [
  ["#1042", "Kaelis", "Grade VIP", 7.99, "Livrée", "text-ok"],
  ["#1041", "Mirko_77", "Pack Fondateur", 19.99, "En file", "text-amber"],
  ["#1040", "Sunna", "500 000 $ DarkRP", 4.99, "Livrée", "text-ok"],
  ["#1039", "Dax", "Grade VIP", 7.99, "Expirée", "text-dim"],
] as const;

export function Preview() {
  const [admin, setAdmin] = useState(true);
  return (
    <section id="apercu" className="scroll-mt-20 bg-raised py-16">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-3xl font-extrabold">Aperçu de la boutique et de l'admin</h2>
        <p className="mb-6 mt-3 text-lg text-dim">Interface illustrative, avec des données d'exemple.</p>
        <div className="mb-5 inline-flex gap-1 rounded-full border border-line bg-bg p-1" role="group" aria-label="Vue affichée">
          {[["Côté admin", true], ["Côté joueur", false]].map(([label, value]) => (
            <button
              key={label as string}
              type="button"
              aria-pressed={admin === value}
              onClick={() => setAdmin(value as boolean)}
              className={cx("rounded-full px-4 py-1.5 text-sm font-bold", admin === value ? "bg-accent text-white" : "text-dim")}
            >
              {label}
            </button>
          ))}
        </div>
        {admin ? (
          <div className="overflow-hidden rounded-lg border border-line bg-bg">
            <p className="border-b border-line bg-raised px-5 py-2.5 font-mono text-xs text-dim">Administration · Commandes</p>
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="text-xs text-dim">
                  <tr>{["Commande", "Joueur", "Article", "Montant", "Livraison"].map((h) => <th key={h} className="border-b border-line px-5 py-3">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {ORDERS.map(([id, player, item, total, status, tone]) => (
                    <tr key={id} className="border-b border-line last:border-0">
                      <td className="px-5 py-3 font-mono">{id}</td>
                      <td className="px-5 py-3">{player}</td>
                      <td className="px-5 py-3">{item}</td>
                      <td className="px-5 py-3 font-mono">{formatPrice(total, "EUR")}</td>
                      <td className="px-5 py-3"><span className={cx("rounded-full border border-current px-2.5 text-xs font-bold", tone)}>{status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="max-w-lg"><Storefront shop={DEMO_SHOP} /></div>
        )}
        <Link href="/?store=demo" className={cx(btn(), "mt-6")}>Essayer la boutique de démonstration</Link>
      </div>
    </section>
  );
}
