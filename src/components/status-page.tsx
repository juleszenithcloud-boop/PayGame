import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Logo } from "./logo";

const TONE = { primary: "bg-primary/15 text-blue-300 ring-primary/40 shadow-glow", success: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/40", warning: "bg-secondary/15 text-amber-300 ring-secondary/40 shadow-glow-amber", danger: "bg-red-500/15 text-red-300 ring-red-500/40" };

/** Gabarit commun des pages de retour, de suivi et de connexion. */
export function StatusPage({ icon: Icon, tone = "primary", eyebrow, title, description, children }: {
  icon: LucideIcon;
  tone?: keyof typeof TONE;
  eyebrow: string;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-5 px-4 py-10">
      <Link href="/" className="mx-auto"><Logo /></Link>
      <div className="text-center">
        <span className={`mx-auto grid size-14 place-items-center rounded-2xl ring-1 ${TONE[tone]}`}>
          <Icon className="size-6" aria-hidden />
        </span>
        <p className="mt-4 font-mono text-xs uppercase tracking-widest text-secondary">{eyebrow}</p>
        <h1 className="mt-2 font-heading text-4xl font-extrabold text-accent">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </main>
  );
}
