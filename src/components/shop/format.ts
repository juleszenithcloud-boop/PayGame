import type { BillingInterval, CatalogPackage } from "./types";

export function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);
}

const INTERVAL: Record<BillingInterval, [string, string]> = {
  DAY: ["jour", "jours"],
  WEEK: ["semaine", "semaines"],
  MONTH: ["mois", "mois"],
  YEAR: ["an", "ans"],
};

/** Ex. « / mois » ou « / 3 mois » pour un abonnement, chaîne vide sinon. */
export function recurrenceLabel(pkg: CatalogPackage): string {
  if (pkg.type !== "SUBSCRIPTION" || !pkg.billingInterval) return "";
  const [one, many] = INTERVAL[pkg.billingInterval];
  return pkg.billingIntervalCount > 1 ? `/ ${pkg.billingIntervalCount} ${many}` : `/ ${one}`;
}

export const TYPE_LABEL = {
  ONE_TIME: "Achat unique",
  SUBSCRIPTION: "Abonnement",
  WALLET_TOPUP: "Recharge wallet",
} as const;
