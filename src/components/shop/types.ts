export type PackageKind = "ONE_TIME" | "SUBSCRIPTION" | "WALLET_TOPUP";
export type BillingInterval = "DAY" | "WEEK" | "MONTH" | "YEAR";

export interface CatalogPackage {
  id: string;
  name: string;
  description: string | null;
  type: PackageKind;
  priceCents: number;
  currency: string;
  billingInterval: BillingInterval | null;
  billingIntervalCount: number;
  categoryName: string;
}

export interface CatalogStore {
  id: string;
  slug: string;
  name: string;
  currency: string;
  /** Passerelles activées et configurées. */
  gateways: ("STRIPE" | "PAYPAL" | "CRYPTO")[];
  packages: CatalogPackage[];
}

export interface CartItem {
  pkg: CatalogPackage;
  quantity: number;
}
