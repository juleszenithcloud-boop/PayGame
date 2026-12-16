import type { PaymentGateway } from "@prisma/client";
import { cryptoProvider } from "./crypto";
import { paypalProvider } from "./paypal";
import { stripeProvider } from "./stripe";
import type { PaymentProvider } from "./types";

export * from "./types";

/** Passerelles externes (le wallet n'en est pas une : voir engine/wallet.ts). */
export const EXTERNAL_GATEWAYS = ["STRIPE", "PAYPAL", "CRYPTO"] as const;
export type ExternalGateway = (typeof EXTERNAL_GATEWAYS)[number];

const registry: Record<ExternalGateway, PaymentProvider> = {
  STRIPE: stripeProvider,
  PAYPAL: paypalProvider,
  CRYPTO: cryptoProvider,
};

export function getProvider(gateway: PaymentGateway): PaymentProvider {
  const provider = registry[gateway as ExternalGateway];
  if (!provider) throw new Error(`Passerelle non supportée : ${gateway}`);
  return provider;
}

/** Passerelles activées par la boutique ET configurées sur le serveur. */
export function availableGateways(enabled: readonly PaymentGateway[]): ExternalGateway[] {
  return EXTERNAL_GATEWAYS.filter((g) => enabled.includes(g) && registry[g].isConfigured());
}
