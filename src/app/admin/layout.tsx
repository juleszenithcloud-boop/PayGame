import Link from "next/link";
import type { Metadata } from "next";
import { LogoutButton } from "@/components/admin/logout-button";
import { isAdminSession } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "PayGame · Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Commandes" },
  { href: "/admin/servers", label: "Serveurs" },
  { href: "/admin/packages", label: "Packs" },
  { href: "/admin/codes", label: "Codes" },
  { href: "/admin/wallet", label: "Wallet" },
  { href: "/admin/settings", label: "Paiements" },
  { href: "/admin/integrations", label: "Intégrations" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const authed = await isAdminSession();
  return (
    <div className="min-h-screen">
      <header className="border-b-2 border-accent bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link href="/admin" className="font-heading text-xl font-bold text-accent">
            Pay<span className="text-primary">Game</span> <span className="font-mono text-xs font-normal uppercase tracking-widest text-secondary">admin</span>
          </Link>
          {authed && (
            <nav className="flex flex-wrap items-center gap-1">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 font-heading text-sm font-semibold text-foreground hover:bg-muted">
                  {n.label}
                </Link>
              ))}
              <Link href="/" className="px-3 py-1.5 text-sm text-muted-foreground underline">Boutique ↗</Link>
              <LogoutButton />
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
