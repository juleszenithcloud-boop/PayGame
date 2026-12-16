import { describe, expect, it } from "vitest";
import { POST as checkoutPOST } from "@/app/api/checkout/route";
import { csvCell, toCsv } from "./csv";
import { hit, resetRateLimits } from "./rate-limit";
import { assertSecureEnv, findInsecureSecrets } from "./security";

// Lu au premier appel d'env() : limite basse pour ce fichier uniquement.
process.env.RATE_LIMIT_CHECKOUT = "2";

const strong = { ADMIN_SECRET: "k3J9-qLm2Xv7Rt5Pz1Wd8", API_KEY_PEPPER: "9f2c4a7b1e8d3c6a5b0f9e2d7c4a1b8e" };

describe("contrôle des secrets en production", () => {
  it("accepte des secrets aléatoires", () => {
    expect(findInsecureSecrets(strong)).toEqual([]);
    expect(() => assertSecureEnv({ ...strong, NODE_ENV: "production" })).not.toThrow();
  });

  it.each([
    ["ADMIN_SECRET", "change-me-admin-secret-0000000000"],
    ["ADMIN_SECRET", ""],
    ["API_KEY_PEPPER", "0".repeat(64)],
    ["CRON_SECRET", "change-me-cron-secret-00000000000"],
    ["CRYPTO_WEBHOOK_SECRET", "court"],
  ])("refuse %s faible", (name, value) => {
    const vars = { ...strong, [name]: value, NODE_ENV: "production" };
    expect(() => assertSecureEnv(vars)).toThrow(name);
  });

  it("vérifie le secret Stripe seulement si Stripe est configuré, sans divulguer de valeur", () => {
    expect(findInsecureSecrets({ ...strong, STRIPE_SECRET_KEY: "sk_test_replace_me", STRIPE_WEBHOOK_SECRET: "whsec_replace_me" })).toEqual([]);
    const problems = findInsecureSecrets({ ...strong, STRIPE_SECRET_KEY: "sk_live_abc", STRIPE_WEBHOOK_SECRET: "whsec_replace_me" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).not.toContain("whsec_replace_me");
  });

  it("ne bloque pas le développement", () => {
    expect(() => assertSecureEnv({ NODE_ENV: "development", ADMIN_SECRET: "change-me" })).not.toThrow();
  });
});

describe("rate limiting", () => {
  it("bloque au-delà de la limite puis repart à la fenêtre suivante", () => {
    resetRateLimits();
    expect([1, 2, 3].map(() => hit("k", 2, 1000, 0))).toEqual([true, true, false]);
    expect(hit("k", 2, 1000, 1001)).toBe(true);
  });

  it("POST /api/checkout répond 429 ; changer l'en-tête côté client ne contourne pas le proxy", async () => {
    resetRateLimits();
    const post = (xff: string) =>
      checkoutPOST(new Request("http://localhost/api/checkout", { method: "POST", headers: { "x-forwarded-for": xff }, body: "{}" }));
    expect((await post("1.1.1.1, 9.9.9.9")).status).toBe(400);
    expect((await post("2.2.2.2, 9.9.9.9")).status).toBe(400);
    expect((await post("3.3.3.3, 9.9.9.9")).status).toBe(429);
  });
});

describe("export CSV", () => {
  it("échappe les séparateurs et neutralise les formules", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell(-5)).toBe("-5");
    expect(toCsv(["a"], [[null]])).toBe("a\r\n\r\n");
  });
});
