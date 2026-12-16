"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CreditCard, ExternalLink, LayoutDashboard, Menu, Package, Plug, Receipt, Ticket } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { LogoutButton } from "./logout-button";

/** `tabs` : pages regroupées sous une même entrée, affichées en onglets en haut du contenu. */
const NAV: { href: string; label: string; icon: typeof Menu; tabs?: [string, string][] }[] = [
  { href: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Commandes", icon: Receipt },
  { href: "/admin/packages", label: "Serveurs & Packs", icon: Package, tabs: [["/admin/packages", "Packs"], ["/admin/servers", "Serveurs de jeux"]] },
  { href: "/admin/codes", label: "Codes & Wallet", icon: Ticket, tabs: [["/admin/codes", "Codes & Créateurs"], ["/admin/wallet", "Wallet Joueurs"]] },
  { href: "/admin/settings", label: "Paiements", icon: CreditCard },
  { href: "/admin/integrations", label: "Intégrations", icon: Plug },
];

const isActive = (path: string, item: (typeof NAV)[number]) =>
  item.href === "/admin" ? path === item.href : (item.tabs?.map(([h]) => h) ?? [item.href]).some((h) => path.startsWith(h));

type StoreInfo = { name: string; slug: string } | null;

function SidebarBody({ store, onNavigate }: { store: StoreInfo; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-accent px-3 pb-20 pt-5 text-white">
      <div className="px-3">
        <Link href="/admin" onClick={onNavigate}>
          <Logo inverted />
        </Link>
        <p className="mt-2 truncate text-xs text-white/60">
          {store ? <>{store.name} · <span className="font-mono">{store.slug}</span></> : "Boutique à configurer"}
        </p>
      </div>

      <nav className="mt-7 flex flex-col gap-1" aria-label="Navigation admin">
        {NAV.map((item) => {
          const active = isActive(path, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-primary text-white shadow-sm" : "text-white/75 hover:bg-white/10 hover:text-white",
              )}
            >
              <item.icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
        <Link href={store ? `/?store=${store.slug}` : "/"} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/65 hover:bg-white/10 hover:text-white">
          <ExternalLink className="size-4" aria-hidden /> Voir la boutique
        </Link>
        <LogoutButton />
      </div>
    </div>
  );
}

export function SectionTabs() {
  const path = usePathname();
  const tabs = NAV.find((n) => n.tabs && isActive(path, n))?.tabs;
  if (!tabs) return null;
  return (
    <nav aria-label="Sous-section" className="inline-flex gap-1 rounded-lg border border-border bg-stone-100 p-1">
      {tabs.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path.startsWith(href) ? "page" : undefined}
          className={cn("rounded-md px-3 py-1.5 text-sm font-semibold", path.startsWith(href) ? "bg-card text-primary shadow-xs" : "text-muted-foreground hover:text-accent")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function AdminSidebar({ store }: { store: StoreInfo }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <SidebarBody store={store} />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card px-4 py-3 lg:hidden">
        <Link href="/admin">
          <Logo />
        </Link>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Ouvrir le menu">
              <Menu />
            </Button>
          </DialogTrigger>
          <SheetContent title="Menu" side="left" className="w-72 border-0 bg-accent [&>button:last-child]:text-white">
            <SidebarBody store={store} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Dialog>
      </header>
    </>
  );
}
