import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "./card";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-accent sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "primary" }: { label: string; value: string; hint?: string; icon: LucideIcon; tone?: "primary" | "success" | "warning" | "plum" }) {
  const tones = {
    primary: ["border-t-primary", "bg-primary/15 text-blue-300 ring-1 ring-primary/40"],
    success: ["border-t-emerald-600", "bg-emerald-500 text-white"],
    warning: ["border-t-secondary", "bg-secondary/15 text-amber-300 ring-1 ring-secondary/40"],
    plum: ["border-t-violet", "bg-violet/15 text-violet ring-1 ring-violet/40"],
  } as const;
  return (
    <Card className={cn("relative overflow-hidden border-t-2 p-3.5 sm:p-5", tones[tone][0])}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground sm:text-xs">{label}</p>
        <span className={cn("grid size-9 shrink-0 place-items-center sm:size-12 rounded-xl shadow-sm", tones[tone][1])}>
          <Icon className="size-5 sm:size-6" aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tracking-tight sm:text-3xl text-accent">{value}</p>
      {hint && <p className="mt-1.5 text-sm font-medium text-muted-foreground">{hint}</p>}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, children, className }: { icon: LucideIcon; title: string; description: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-blue-300 shadow-glow">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-heading font-bold text-accent">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {children}
    </div>
  );
}
