import { SiteFooter, SiteHeader } from "./site/chrome";

/** Pages de suivi, de retour de paiement et de connexion : bandeau de titre puis contenu. */
export function Frame({ eyebrow, title, sub, actions, children }: {
  eyebrow: string;
  title: string;
  sub?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <div className="border-b border-line">
          <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4 px-4 py-10">
            <div className="min-w-0">
              <p className="text-sm text-accent">{eyebrow}</p>
              <h1 className="mt-1 break-words text-3xl font-bold">{title}</h1>
              {sub && <p className="mt-2 max-w-xl text-dim">{sub}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          </div>
        </div>
        {children && <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>}
      </main>
      <SiteFooter />
    </div>
  );
}
