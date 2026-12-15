import type { PaymentGateway } from "@prisma/client";
import { stripeProvider } from "./stripe";
import type { PaymentProvider } from "./types";

export * from "./types";

// Pour ajouter PayPal ou Crypto : implémenter PaymentProvider et l'enregistrer ici.
const registry: Partial<Record<PaymentGateway, PaymentProvider>> = {
  STRIPE: stripeProvider,
};

export function getProvider(gateway: PaymentGateway): PaymentProvider {
  const provider = registry[gateway];
  if (!provider) throw new Error(`Passerelle non supportée : ${gateway}`);
  return provider;
}
