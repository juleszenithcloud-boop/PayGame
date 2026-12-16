import { Check, Coins, Crown, Package, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice, recurrenceLabel, TYPE_LABEL } from "./format";
import type { CatalogPackage } from "./types";

export function PackageCard({ pkg, inCart, onAdd }: { pkg: CatalogPackage; inCart: number; onAdd: () => void }) {
  const recurring = pkg.type === "SUBSCRIPTION";
  const topup = pkg.type === "WALLET_TOPUP";
  const vip = /vip|mvp|premium/i.test(`${pkg.name} ${pkg.categoryName}`);
  const Icon = topup ? Coins : vip ? Crown : Package;

  return (
    <article
      className={`group flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${inCart ? "border-primary ring-1 ring-primary" : "border-border"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`grid size-11 place-items-center rounded-lg ${vip || recurring ? "bg-amber-50 text-secondary" : "bg-blue-50 text-primary"}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <Badge variant={recurring ? "warning" : topup ? "plum" : "default"}>
          {recurring && <RefreshCw aria-hidden />}
          {TYPE_LABEL[pkg.type]}
        </Badge>
      </div>
      <div className="flex-1 space-y-1">
        <h3 className="font-heading text-lg font-bold text-accent">{pkg.name}</h3>
        {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
      </div>
      <p className="font-mono text-2xl font-semibold tracking-tight text-accent">
        {formatPrice(pkg.priceCents, pkg.currency)}
        {recurring && <span className="ml-1 text-xs font-normal text-muted-foreground">{recurrenceLabel(pkg)}</span>}
      </p>
      <Button onClick={onAdd} variant={inCart ? "accent" : "default"} className="w-full">
        {inCart ? <Check /> : <Plus />} {inCart ? `Dans le panier (${inCart})` : "Ajouter au panier"}
      </Button>
    </article>
  );
}
