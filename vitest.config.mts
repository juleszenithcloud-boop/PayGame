import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** URL de la base pour les tests d'intégration : TEST_DATABASE_URL > DATABASE_URL > .env > valeur factice. */
function databaseUrl(): string {
  const fromDotenv = (() => {
    try {
      return /^DATABASE_URL=["']?([^"'\r\n]+)["']?/m.exec(readFileSync(".env", "utf8"))?.[1];
    } catch {
      return undefined;
    }
  })();
  return process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? fromDotenv ?? "postgresql://test:test@localhost:5432/test";
}

export default defineConfig({
  resolve: {
    // Même alias que tsconfig : "@/..." -> src/...
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    testTimeout: 20_000,
    include: ["src/**/*.test.ts"],
    // Variables minimales pour src/lib/env.ts (aucune vraie clé).
    env: {
      APP_URL: "http://localhost:3000",
      DATABASE_URL: databaseUrl(),
      STRIPE_SECRET_KEY: "sk_test_unit",
      STRIPE_WEBHOOK_SECRET: "whsec_unit",
      API_KEY_PEPPER: "0123456789abcdef0123456789abcdef0123456789abcdef",
      ADMIN_SECRET: "unit-test-admin-secret",
      CRON_SECRET: "unit-test-cron-secret",
      // Désactivé pour les tests de routes ; le limiteur a ses propres tests.
      RATE_LIMIT_CHECKOUT: "0",
      RATE_LIMIT_API: "0",
      PAYPAL_CLIENT_ID: "unit-client",
      PAYPAL_CLIENT_SECRET: "unit-secret",
      PAYPAL_WEBHOOK_ID: "unit-webhook",
      PAYPAL_ENV: "sandbox",
      CRYPTO_WEBHOOK_SECRET: "unit-test-crypto-secret-0123456789",
      CRYPTO_CHECKOUT_URL: "",
      CRYPTO_LTC_ADDRESS: "ltc1qunittestaddress",
      SUBSCRIPTION_GRACE_SECONDS: "259200",
      DELIVERY_LOCK_SECONDS: "120",
      DELIVERY_MAX_ATTEMPTS: "5",
    },
  },
});
