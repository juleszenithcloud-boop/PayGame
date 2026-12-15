import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Même alias que tsconfig : "@/..." -> src/...
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Variables minimales pour src/lib/env.ts (aucune vraie clé).
    env: {
      APP_URL: "http://localhost:3000",
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      STRIPE_SECRET_KEY: "sk_test_unit",
      STRIPE_WEBHOOK_SECRET: "whsec_unit",
      API_KEY_PEPPER: "0123456789abcdef0123456789abcdef0123456789abcdef",
      ADMIN_SECRET: "unit-test-admin-secret",
      DELIVERY_LOCK_SECONDS: "120",
      DELIVERY_MAX_ATTEMPTS: "5",
    },
  },
});
