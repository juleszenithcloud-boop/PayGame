import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Logo } from "./logo";

const TONE = { primary: "bg-blue-50 text-primary", success: "bg-emerald-50 text-emerald-700", warning: "bg-amber-50 text-secondary", danger: "bg-red-50 text-red-700" };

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
        <span className={`mx-auto grid size-14 place-items-center rounded-2xl ${TONE[tone]}`}>
          <Icon className="size-6" aria-hidden />
        </span>
        <p className="mt-4 font-mono text-xs uppercase tracking-widest text-secondary">{eyebrow}</p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-accent">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </main>
  );
}
