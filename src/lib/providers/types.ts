import type { PaymentGateway } from "@prisma/client";

export interface CheckoutLine {
  name: string;
  unitAmountCents: number;
  quantity: number;
  /** Présent pour un abonnement récurrent. */
  recurring?: { interval: "day" | "week" | "month" | "year"; intervalCount: number };
}

export interface CreateCheckoutInput {
  orderId: string;
  currency: string;
  lines: CheckoutLine[];
  discountCents: number;
  customerEmail?: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSession {
  gatewayRef: string;
  url: string;
}

/** Événement de paiement normalisé, indépendant de la passerelle. */
export type PaymentEvent =
  | { id: string; kind: "payment.succeeded"; orderId: string; paymentRef: string | null; subscriptionRef: string | null; amount?: PaidAmount }
  /** Paiement d'un abonnement : 1re échéance (commande PENDING) ou renouvellement. */
  | { id: string; kind: "subscription.payment"; orderId: string; subscriptionRef: string; paymentRef: string; periodEnd: Date | null; amount?: PaidAmount }
  /** `amountCents` absent = remboursement total. */
  | { id: string; kind: "payment.refunded"; paymentRef: string; amountCents?: number }
  | { id: string; kind: "payment.disputed"; paymentRef: string }
  | { id: string; kind: "subscription.renewed"; subscriptionRef: string; periodEnd: Date }
  | { id: string; kind: "subscription.ended"; subscriptionRef: string }
  | { id: string; kind: "ignored" };

export interface PaidAmount {
  cents: number;
  currency: string;
}

export class WebhookSignatureError extends Error {}

export interface PaymentProvider {
  readonly gateway: PaymentGateway;
  /** true si les variables d'environnement nécessaires sont renseignées. */
  isConfigured(): boolean;
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession>;
  /** Vérifie la signature sur le corps brut, puis normalise l'événement. */
  parseWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent>;
}
