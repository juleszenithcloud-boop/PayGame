import { z } from "zod";

const url = z.string().trim().max(500).regex(/^(https?:\/\/[^\s"'<>]+)?$/, "adresse en http(s):// attendue");

export const appearanceSchema = z.object({
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "couleur au format #rrggbb"),
  logoUrl: url,
  bannerUrl: url,
  headline: z.string().trim().max(120),
  tagline: z.string().trim().max(300),
  // « < » interdit : le CSS est inséré dans une balise <style> et ne doit pas pouvoir en sortir.
  customCss: z.string().max(20_000).regex(/^[^<]*$/, "le caractère < est interdit"),
});

export type Appearance = z.infer<typeof appearanceSchema>;

/** "#ff1e8a" -> "255 30 138", le format attendu par les variables de couleur. */
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
