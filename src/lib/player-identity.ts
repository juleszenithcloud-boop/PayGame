import { z } from "zod";

export const playerSchema = z
  .object({
    username: z.string().trim().min(1).max(32),
    steamId64: z.string().regex(/^\d{17}$/).optional(),
    license: z.string().regex(/^(license:)?[0-9a-f]{40}$/i).optional(),
    uuid: z.string().uuid().optional(),
  })
  .refine((p) => p.steamId64 || p.license || p.uuid, { message: "Un identifiant joueur est requis (steamId64, license ou uuid)" });

export type PlayerIdentity = z.infer<typeof playerSchema>;

/** Clé unique Prisma du joueur dans une boutique. */
export function identityWhere(storeId: string, p: PlayerIdentity) {
  return p.steamId64
    ? { storeId_steamId64: { storeId, steamId64: p.steamId64 } }
    : p.license
      ? { storeId_license: { storeId, license: p.license } }
      : { storeId_uuid: { storeId, uuid: p.uuid! } };
}
