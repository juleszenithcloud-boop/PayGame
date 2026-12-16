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
      className={`group flex flex-col gap-4 surface-glow relative overflow-hidden rounded-2xl border bg-card/80 p-5 transition-all hover:-translate-y-1 hover:border-primary/50 ${inCart ? "border-primary shadow-glow" : "border-border"}`}
    >
      <div aria-hidden className={`pointer-events-none absolute -right-10 -top-10 size-32 rounded-full blur-2xl ${vip || recurring ? "bg-secondary/20" : "bg-primary/20"}`} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={`grid size-11 place-items-center rounded-xl ring-1 ring-inset ring-white/10 ${vip || recurring ? "bg-secondary/15 text-amber-300" : "bg-primary/15 text-blue-300"}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <Badge variant={recurring ? "warning" : topup ? "plum" : "default"}>
          {recurring && <RefreshCw aria-hidden />}
          {TYPE_LABEL[pkg.type]}
        </Badge>
      </div>
      <div className="flex-1 space-y-1">
        <h3 className="font-heading text-xl font-extrabold text-accent">{pkg.name}</h3>
        {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
      </div>
      <p className="font-mono text-3xl font-bold tracking-tight text-accent">
        {formatPrice(pkg.priceCents, pkg.currency)}
        {recurring && <span className="ml-1 text-xs font-normal text-muted-foreground">{recurrenceLabel(pkg)}</span>}
      </p>
      <Button onClick={onAdd} variant={inCart ? "outline" : "default"} className="w-full">
        {inCart ? <Check /> : <Plus />} {inCart ? `Dans le panier (${inCart})` : "Ajouter au panier"}
      </Button>
    </article>
  );
}
