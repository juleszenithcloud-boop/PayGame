import { z } from "zod";

/** Code promo / créateur : normalisé en MAJUSCULES (le checkout recherche en majuscules). */
export const codeField = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{2,40}$/, "Code : lettres, chiffres, _ et - (2 à 40 car.)")
  .transform((c) => c.toUpperCase());
