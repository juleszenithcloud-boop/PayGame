import Link from "next/link";
import { Brand, btn, cx } from "@/components/ui/kit";
import { DEMO_SHOP, GAMES, GAME_IDS } from "./data";
import { LandingHeader, Onboarding, Preview } from "./interactive";
import { Storefront } from "./storefront";

const HOW = [
  ["Créez la boutique", "Nom, adresse, puis vos grades, abonnements, packs, objets et crédits."],
  ["Connectez le serveur", "Installez le connecteur de votre jeu et associez-le avec une clé API."],
  ["Vendez, c'est livré", "Le paiement déclenche les commandes en jeu. Le serveur accuse réception et le joueur suit sa commande."],
];

const FEATURES = [
  { eyebrow: "Abonnements", title: "Le VIP se renouvelle et expire tout seul", text: "Vos abonnements sont renouvelés automatiquement, et le grade est retiré à l'expiration.", items: ["Renouvellement et échéance", "Commandes à l'octroi et au retrait", "État visible par le joueur"], rows: [["Grade VIP", "Renouvelé"], ["Échéance", "16/01"], ["À l'expiration", "Grade retiré"]] },
  { eyebrow: "Wallet et cadeaux", title: "Un solde par joueur, des packs à offrir", text: "Chaque joueur recharge son wallet, paie avec et peut offrir un pack à un autre.", items: ["Recharge de crédits", "Paiement avec le solde", "Cadeaux entre joueurs"], rows: [["Solde", "12,50 €"], ["Pack Fondateur", "Offert à Sunna"], ["Recharge", "+ 10,00 €"]] },
  { eyebrow: "Créateurs", title: "Codes créateurs et commissions suivies", text: "Récompensez vos streamers et partenaires sans tableur à côté.", items: ["Codes promo", "Codes créateurs", "Suivi des commissions"], rows: [["Code", "KAELIS10"], ["Remise", "10 %"], ["Commission", "5 %"]] },
  { eyebrow: "Développeurs", title: "API et webhooks signés", text: "Branchez Discord, vos outils internes ou votre propre site.", items: ["Clés API", "Webhooks", "Signatures HMAC"], rows: [["Événement", "order.delivered"], ["Signature", "HMAC vérifiée"], ["Réponse", "200 OK"]] },
];

const PAYMENTS = [
  ["Carte bancaire", "Encaissement via Stripe."],
  ["PayPal", "Le compte PayPal du joueur."],
  ["Crypto", "Paiement en cryptomonnaie."],
  ["Wallet", "Le solde du joueur."],
];

const SECURITY = [
  ["Signatures HMAC", "Les webhooks sortants sont signés et peuvent être vérifiés."],
  ["File de livraison", "Une commande reste en attente tant que le serveur ne l'a pas confirmée."],
  ["Hébergée chez vous", "Votre machine, votre base, vos clés : la boutique reste sous votre contrôle."],
];

const section = "mx-auto max-w-6xl scroll-mt-20 px-4 py-16";

export function Landing() {
  return (
    <>
      <LandingHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
              Votre boutique de serveur, livrée en&nbsp;jeu <span className="text-accent">automatiquement.</span>
            </h1>
            <p className="mb-8 mt-5 max-w-xl text-lg text-dim">
              Vendez grades, VIP, packs et crédits sur Garry's Mod, FiveM et Minecraft. Hébergez la boutique chez vous et gardez la main sur tout.
            </p>
            <div className="mb-8 flex flex-wrap gap-3">
              <a href="#creer" className={cx(btn("solid"), "h-12 px-6")}>Créer ma boutique</a>
              <a href="#apercu" className={cx(btn(), "h-12 px-6")}>Voir l'aperçu</a>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-dim">
              {["Livraison automatique", "Stripe, PayPal, crypto", "Sans commission"].map((f) => (
                <li key={f}><span aria-hidden className="text-accent">✓ </span>{f}</li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-xl bg-soft p-3"><Storefront shop={DEMO_SHOP} /></div>
        </section>

        <Onboarding />

        <section id="fonctionnement" className={section}>
          <h2 className="text-3xl font-extrabold">Comment ça marche</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {HOW.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-line pt-5">
                <span className="rounded-full bg-soft px-3 py-0.5 font-mono text-sm font-bold text-accent">0{i + 1}</span>
                <h3 className="mb-2 mt-4 text-lg font-bold">{title}</h3>
                <p className="text-dim">{text}</p>
              </li>
            ))}
          </ol>
          <h3 className="mb-5 mt-14 text-xl font-bold">Paiements acceptés</h3>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PAYMENTS.map(([title, text]) => (
              <li key={title} className="rounded-lg bg-raised p-6">
                <p className="font-bold">{title}</p>
                <p className="text-sm text-dim">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="fonctionnalites" className={section}>
          <h2 className="text-3xl font-extrabold">Tout pour monétiser proprement</h2>
          {FEATURES.map((f) => (
            <article key={f.title} className="mt-14 grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div>
                <p className="text-sm font-bold text-accent">{f.eyebrow}</p>
                <h3 className="mb-3 mt-1 text-2xl font-extrabold">{f.title}</h3>
                <p className="mb-3 text-dim">{f.text}</p>
                <ul className="space-y-1.5 text-sm">
                  {f.items.map((item) => <li key={item}><span aria-hidden className="mr-2 font-extrabold text-accent">✓</span>{item}</li>)}
                </ul>
              </div>
              <div className="min-w-0 rounded-xl bg-soft p-3">
                <dl className="divide-y divide-line rounded-lg border border-line bg-bg px-5 py-2">
                  {f.rows.map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-4 py-4">
                      <dt className="text-dim">{label}</dt>
                      <dd className="font-mono font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>
          ))}
        </section>

        <section id="connecteurs" className={section}>
          <h2 className="text-3xl font-extrabold">Jeux et connecteurs</h2>
          <p className="mt-3 max-w-xl text-lg text-dim">Le connecteur exécute vos commandes sur le serveur et confirme chaque livraison.</p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {GAME_IDS.map((id) => (
              <article key={id} className="min-w-0 rounded-lg bg-raised p-6">
                <h3 className="text-lg font-bold">{GAMES[id].label}</h3>
                <p className="text-dim">{GAMES[id].connector}</p>
                <p className="mb-2 mt-4 text-sm">Exemple de commande à la livraison :</p>
                <code className="block break-words rounded-md border border-line bg-bg px-3 py-2 text-xs">{GAMES[id].command}</code>
              </article>
            ))}
          </div>
          <h3 className="mb-5 mt-14 text-xl font-bold">Fiabilité et sécurité</h3>
          <div className="grid gap-5 md:grid-cols-3">
            {SECURITY.map(([title, text]) => (
              <div key={title} className="border-t-2 border-line pt-5">
                <p className="mb-1 font-bold">{title}</p>
                <p className="text-dim">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <Preview />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-3 text-dim">La boutique self-hosted pour serveurs de jeu.</p>
          </div>
          {[
            ["Produit", [["#fonctionnement", "Fonctionnement"], ["#fonctionnalites", "Fonctionnalités"], ["#apercu", "Aperçu boutique"]]],
            ["Jeux", [["#connecteurs", "Garry's Mod"], ["#connecteurs", "FiveM"], ["#connecteurs", "Minecraft"]]],
            ["Démarrer", [["#creer", "Créer ma boutique"], ["/?store=demo", "Boutique de démo"], ["/admin", "Administration"]]],
          ].map(([title, links]) => (
            <nav key={title as string} aria-label={title as string} className="flex flex-col items-start gap-1.5 text-sm">
              <p className="font-bold">{title as string}</p>
              {(links as [string, string][]).map(([href, label]) => (
                <Link key={label} href={href} className="text-dim hover:text-accent">{label}</Link>
              ))}
            </nav>
          ))}
        </div>
        <p className="mx-auto max-w-6xl border-t border-line px-4 py-5 text-[13px] text-dim">
          © {new Date().getFullYear()} PayGame. Non affilié à Facepunch, Cfx.re, Mojang ou Microsoft.
        </p>
      </footer>
    </>
  );
}
