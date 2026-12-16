import Link from "next/link";
import { BackToShop } from "./back-to-shop";
import { Brand, Button, Input } from "@/components/ui/kit";

/** En-tête public : marque, boutique, suivi de commande, action (panier). */
export function SiteHeader({ store, action, logo }: { store?: string; action?: React.ReactNode; logo?: string }) {
  return (
    <header className="pg-header sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 px-4 py-3 lg:grid-cols-[auto_1fr_1fr_auto]">
        <Link href="/">
          {logo ? <img src={logo} alt="Accueil" className="h-9 max-w-40 object-contain" /> : <Brand />}
        </Link>
        <div className="justify-self-end lg:order-last">{action}</div>
        <form action="/" method="get" className="col-span-2 flex min-w-0 gap-2 sm:col-span-1 lg:max-w-xs">
          <Input name="store" defaultValue={store} aria-label="Boutique (slug ou ID)" placeholder="Boutique (slug ou ID)" className="h-9 min-w-0 font-mono text-[13px]" />
          <Button type="submit" size="sm" className="h-9">Ouvrir</Button>
        </form>
        <form action="/checkout/success" method="get" className="col-span-2 flex min-w-0 gap-2 sm:col-span-1 lg:max-w-sm lg:justify-self-end lg:w-full">
          <Input name="order" required aria-label="Numéro de commande à suivre" placeholder="N° de commande à suivre" className="h-9 min-w-0 font-mono text-[13px]" />
          <Button type="submit" size="sm" className="h-9">Suivre</Button>
        </form>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-panel">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Brand />
          <p className="mt-3 max-w-sm text-sm text-dim">Boutique en jeu open source et auto-hébergée, sans commission sur les ventes.</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-heading font-bold">Boutique</p>
          <ul className="space-y-2 text-dim">
            <li><BackToShop className="hover:text-ink">Catalogue</BackToShop></li>
            <li><Link href="/" className="hover:text-ink">À propos de PayGame</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-heading font-bold">Équipe</p>
          <ul className="space-y-2 text-dim">
            <li><Link href="/admin" className="hover:text-ink">Administration</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
