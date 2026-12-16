type Vars = Record<string, string | undefined>;

const EXAMPLE = /change-?me|replace_?me|remplacez|example|secret-?here/i;

/** Raison pour laquelle un secret est inacceptable en production, ou null. */
function weakness(value: string | undefined): string | null {
  if (!value) return "non défini";
  if (EXAMPLE.test(value)) return "valeur d'exemple";
  if (value.length < 16) return "trop court (16 caractères minimum)";
  if (new Set(value).size < 8) return "pas assez aléatoire";
  return null;
}

/** Liste les secrets dangereux (sans jamais inclure leur valeur). */
export function findInsecureSecrets(vars: Vars): string[] {
  const names = ["ADMIN_SECRET", "API_KEY_PEPPER"];
  if (vars.CRON_SECRET) names.push("CRON_SECRET");
  if (vars.CRYPTO_WEBHOOK_SECRET) names.push("CRYPTO_WEBHOOK_SECRET");
  // Stripe réellement utilisé => son secret de webhook doit être réel.
  if (vars.STRIPE_SECRET_KEY && !EXAMPLE.test(vars.STRIPE_SECRET_KEY)) names.push("STRIPE_WEBHOOK_SECRET");

  return names.flatMap((name) => {
    const reason = weakness(vars[name]);
    return reason ? [`${name} : ${reason}`] : [];
  });
}

/** En production, refuse de démarrer avec des secrets d'exemple. */
export function assertSecureEnv(vars: Vars = process.env): void {
  if (vars.NODE_ENV !== "production") return;
  const problems = findInsecureSecrets(vars);
  if (problems.length) {
    throw new Error(`Configuration non sécurisée, démarrage refusé :\n- ${problems.join("\n- ")}\nGénérez des secrets avec : openssl rand -hex 32`);
  }
}
