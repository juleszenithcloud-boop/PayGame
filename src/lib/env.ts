import { z } from "zod";

const schema = z.object({
  APP_URL: z.string().url(),
  DATABASE_URL: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1),
  // PayPal (optionnel)
  PAYPAL_CLIENT_ID: z.string().optional(),
  PAYPAL_CLIENT_SECRET: z.string().optional(),
  PAYPAL_WEBHOOK_ID: z.string().optional(),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  // Crypto (optionnel) : page d'un processeur externe OU adresses affichées par PayGame
  CRYPTO_WEBHOOK_SECRET: z.string().optional(),
  CRYPTO_CHECKOUT_URL: z.string().optional(),
  CRYPTO_LTC_ADDRESS: z.string().optional(),
  CRYPTO_USDC_ADDRESS: z.string().optional(),
  // Prix d'une unité dans la devise de la boutique (ex. 80.5), pour afficher le montant à envoyer.
  CRYPTO_LTC_RATE: z.string().optional(),
  CRYPTO_USDC_RATE: z.string().optional(),
  API_KEY_PEPPER: z.string().min(32),
  ADMIN_SECRET: z.string().min(16),
  // Optionnel : sans lui, la route cron répond 503.
  CRON_SECRET: z.string().min(16).optional(),
  // Marge après la fin de période avant révocation (le renouvellement Stripe arrive avec du retard).
  SUBSCRIPTION_GRACE_SECONDS: z.coerce.number().int().min(0).default(259_200),
  // Requêtes par minute et par IP (0 = désactivé).
  RATE_LIMIT_CHECKOUT: z.coerce.number().int().min(0).default(20),
  RATE_LIMIT_API: z.coerce.number().int().min(0).default(120),
  DELIVERY_LOCK_SECONDS: z.coerce.number().int().positive().default(120),
  DELIVERY_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Lecture paresseuse : n'échoue qu'à l'usage, jamais au build. */
export function env(): Env {
  cached ??= schema.parse(process.env);
  return cached;
}
