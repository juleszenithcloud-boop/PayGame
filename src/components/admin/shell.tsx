"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, Button, btn, cx } from "@/components/ui/kit";
import { useApi } from "./use-api";

const GROUPS: [string, [string, string][]][] = [
  ["Activité", [["/admin", "Vue d'ensemble"], ["/admin/orders", "Commandes"], ["/admin/wallet", "Wallet"]]],
  ["Catalogue", [["/admin/packages", "Packs"], ["/admin/codes", "Codes"], ["/admin/servers", "Serveurs"]]],
  ["Réglages", [["/admin/appearance", "Apparence"], ["/admin/settings", "Paiements"], ["/admin/integrations", "Intégrations"], ["/admin/emails", "E-mails"], ["/admin/account", "Compte"]]],
];

/** En-tête, puis navigation dans la page à gauche (en ligne sur mobile). Rien n'est fixé en bas. */
export function AdminShell({ store, children }: { store: { name: string; slug: string } | null; children: React.ReactNode }) {
  const path = usePathname();
  const { call, busy, router } = useApi();

  async function logout() {
    await call("logout", "POST", undefined, false);
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <>
      <header className="border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin"><Brand /></Link>
            {store && <span className="truncate border-l border-line pl-3 text-sm text-dim">{store.name}</span>}
          </div>
          <div className="flex gap-2">
            <Link href={store ? `/?store=${store.slug}` : "/"} className={btn("quiet", "sm")}>Voir la boutique</Link>
            <Button size="sm" disabled={busy} onClick={logout}>Déconnexion</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Administration" className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex flex-wrap gap-1 lg:block lg:space-y-6">
            {GROUPS.map(([title, links]) => (
              <div key={title} className="contents lg:block">
                <p className="mb-2 hidden px-3 text-xs text-dim lg:block">{title}</p>
                <ul className="contents lg:block lg:space-y-1">
                  {links.map(([href, label]) => {
                    const active = href === "/admin" ? path === href : path.startsWith(href);
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          className={cx("block rounded-md px-3 py-2 text-sm", active ? "bg-ink font-semibold text-white" : "font-semibold text-dim hover:text-ink")}
                        >
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>
        <main className="min-w-0 space-y-5 pb-12">{children}</main>
      </div>
    </>
  );
}
