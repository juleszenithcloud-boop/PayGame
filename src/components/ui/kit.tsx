import * as React from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const VARIANTS = {
  solid: "border-solid bg-solid text-white hover:bg-[#2157ea]",
  quiet: "border-edge text-ink hover:bg-raised",
  danger: "border-edge text-bad hover:bg-raised",
};

export function btn(variant: keyof typeof VARIANTS = "quiet", size: "sm" | "md" = "md") {
  return cx(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
    size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-10 px-4 text-sm",
    VARIANTS[variant],
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; size?: "sm" | "md" };

export function Button({ variant, size, className, type = "button", ...p }: ButtonProps) {
  return <button type={type} className={cx(btn(variant, size), className)} {...p} />;
}

const control =
  "block w-full rounded-md border border-edge bg-bg px-3 text-sm text-ink placeholder:text-dim/60 focus:border-accent disabled:opacity-50";

export const Input = ({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) => <input className={cx(control, "h-10", className)} {...p} />;
export const Select = ({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => <select className={cx(control, "h-10", className)} {...p} />;
export const Textarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cx(control, "py-2", className)} {...p} />;

/** Libellé qui enveloppe son champ : pas d'identifiants à synchroniser. */
export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 block text-[13px] text-dim">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-dim">{hint}</span>}
    </label>
  );
}

export const Check = ({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode }) => (
  <label className="flex cursor-pointer items-center gap-2 text-sm">
    <input type="checkbox" className="size-4 shrink-0 accent-[#4d7cff]" {...p} />
    <span>{label}</span>
  </label>
);

export function Panel({ title, aside, className, children }: { title?: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cx("min-w-0 rounded-lg border border-line bg-panel", className)}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-sm font-bold">{title}</h2>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        {sub && <p className="text-sm text-dim">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-dim">{children}</div>}
    </div>
  );
}

export function Metrics({ items }: { items: { label: string; value: string; hint?: string }[] }) {
  return (
    <dl className={cx("grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line", items.length === 4 && "lg:grid-cols-4")}>
      {items.map((m) => (
        <div key={m.label} className="bg-panel px-4 py-3.5">
          <dt className="text-[13px] text-dim">{m.label}</dt>
          <dd className="break-words font-mono text-xl font-semibold sm:text-2xl">{m.value}</dd>
          {m.hint && <dd className="text-xs text-dim">{m.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

const TONES: Record<string, [string, string]> = {
  PENDING: ["En attente", "bg-amber"],
  PAID: ["Payée", "bg-ok"],
  DELIVERED: ["Livrée", "bg-ok"],
  PARTIALLY_DELIVERED: ["Partielle", "bg-amber"],
  REFUNDED: ["Remboursée", "bg-dim"],
  DISPUTED: ["Litige", "bg-bad"],
  QUEUED: ["En file", "bg-amber"],
  IN_PROGRESS: ["En cours", "bg-accent"],
  SENDING: ["Envoi", "bg-accent"],
  FAILED: ["Échec", "bg-bad"],
};

/** État : un point coloré et un mot, sans encadré. */
export function Dot({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]">
      <span className={cx("size-1.5 shrink-0 rounded-full", tone)} aria-hidden />
      {children}
    </span>
  );
}

export function Status({ value }: { value: string }) {
  const [label, tone] = TONES[value] ?? [value, "bg-dim"];
  return <Dot tone={tone}>{label}</Dot>;
}

export const Table = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-x-auto">
    <table className="w-full border-collapse text-left text-sm">{children}</table>
  </div>
);
export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cx("border-b border-line px-3 py-2 text-xs font-medium text-dim first:pl-4 last:pr-4", className)} {...p} />
);
export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cx("border-b border-line px-3 py-2.5 align-top first:pl-4 last:pr-4 [tr:last-child>&]:border-0", className)} {...p} />
);

export function Notice({ tone = "bad", children }: { tone?: "bad" | "amber"; children: React.ReactNode }) {
  return (
    <div role="alert" className={cx("rounded-md border border-line border-l-2 bg-panel px-3 py-2 text-sm", tone === "bad" ? "border-l-bad" : "border-l-amber")}>
      {children}
    </div>
  );
}

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2 font-heading text-base font-bold">
      <span aria-hidden className="grid size-6 place-items-center rounded border border-edge bg-plum font-mono text-xs text-accent">P</span>
      PayGame
    </span>
  );
}
