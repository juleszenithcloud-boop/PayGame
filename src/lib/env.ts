import { z } from "zod";

const schema = z.object({
  APP_URL: z.string().url(),
  DATABASE_URL: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1),
  API_KEY_PEPPER: z.string().min(32),
  ADMIN_SECRET: z.string().min(16),
  // Optionnel : sans lui, la route cron répond 503.
  CRON_SECRET: z.string().min(16).optional(),
  // Marge après la fin de période avant révocation (le renouvellement Stripe arrive avec du retard).
  SUBSCRIPTION_GRACE_SECONDS: z.coerce.number().int().min(0).default(259_200),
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
