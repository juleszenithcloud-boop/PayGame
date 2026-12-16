import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice, recurrenceLabel, TYPE_LABEL } from "./format";
import type { CatalogPackage } from "./types";

export function PackageCard({ pkg, inCart, onAdd }: { pkg: CatalogPackage; inCart: number; onAdd: () => void }) {
  const recurring = pkg.type === "SUBSCRIPTION";
  return (
    <article className={`flex flex-col gap-4 rounded-lg border bg-card p-5 ${inCart ? "border-primary" : "border-border"}`}>
      <div className="flex-1 space-y-1.5">
        <p className={`text-xs ${recurring ? "text-amber-500" : "text-muted-foreground"}`}>{TYPE_LABEL[pkg.type]}</p>
        <h3 className="font-heading text-lg font-bold text-accent">{pkg.name}</h3>
        {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
      </div>
      <p className="font-mono text-2xl font-semibold text-accent">
        {formatPrice(pkg.priceCents, pkg.currency)}
        {recurring && <span className="ml-1 text-xs font-normal text-muted-foreground">{recurrenceLabel(pkg)}</span>}
      </p>
      <Button onClick={onAdd} variant={inCart ? "outline" : "default"} className="w-full">
        {inCart ? <Check /> : <Plus />} {inCart ? `Dans le panier (${inCart})` : "Ajouter au panier"}
      </Button>
    </article>
  );
}
