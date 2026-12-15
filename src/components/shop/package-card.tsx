import { formatPrice, recurrenceLabel, TYPE_LABEL } from "./format";
import type { CatalogPackage } from "./types";

export function PackageCard({ pkg, inCart, onAdd }: { pkg: CatalogPackage; inCart: number; onAdd: () => void }) {
  const recurring = pkg.type === "SUBSCRIPTION";
  return (
    <article className="flex flex-col justify-between gap-5 rounded-lg border border-border bg-card p-5">
      <div className="space-y-2">
        <span
          className={`inline-block rounded-sm px-2 py-0.5 font-mono text-xs uppercase tracking-wider ${
            recurring ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"
          }`}
        >
          {TYPE_LABEL[pkg.type]}
        </span>
        <h3 className="font-heading text-xl font-bold text-accent">{pkg.name}</h3>
        {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="font-mono text-lg font-semibold text-foreground">
          {formatPrice(pkg.priceCents, pkg.currency)}
          {recurring && <span className="ml-1 text-xs font-normal text-muted-foreground">{recurrenceLabel(pkg)}</span>}
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="rounded-md bg-primary px-4 py-2 font-heading text-sm font-semibold text-primary-foreground transition hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {inCart > 0 ? `Ajouter (${inCart})` : "Ajouter"}
        </button>
      </div>
    </article>
  );
}
