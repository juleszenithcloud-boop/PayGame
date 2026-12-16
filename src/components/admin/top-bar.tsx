"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, Button, btn, cx } from "@/components/ui/kit";
import { useApi } from "./use-api";

const LINKS = [
  ["/admin", "Vue d'ensemble"],
  ["/admin/orders", "Commandes"],
  ["/admin/servers", "Serveurs"],
  ["/admin/packages", "Packs"],
  ["/admin/codes", "Codes"],
  ["/admin/wallet", "Wallet"],
  ["/admin/settings", "Paiements"],
  ["/admin/integrations", "Intégrations"],
] as const;

/** Navigation en haut : rien n'est fixé en bas d'écran, rien ne peut se chevaucher. */
export function TopBar({ store }: { store: { name: string; slug: string } | null }) {
  const path = usePathname();
  const { call, busy, router } = useApi();

  async function logout() {
    await call("logout", "POST", undefined, false);
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="border-b border-line bg-panel">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin">
              <Brand />
            </Link>
            {store && <span className="hidden truncate border-l border-line pl-3 text-sm text-dim sm:block">{store.name}</span>}
          </div>
          <div className="flex gap-2">
            <Link href={store ? `/?store=${store.slug}` : "/"} className={btn("quiet", "sm")}>
              Boutique
            </Link>
            <Button size="sm" disabled={busy} onClick={logout}>
              Déconnexion
            </Button>
          </div>
        </div>
        <nav aria-label="Administration" className="-mb-px flex flex-wrap gap-x-5">
          {LINKS.map(([href, label]) => {
            const active = href === "/admin" ? path === href : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx("border-b-2 py-2 text-sm", active ? "border-accent text-ink" : "border-transparent text-dim hover:text-ink")}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
