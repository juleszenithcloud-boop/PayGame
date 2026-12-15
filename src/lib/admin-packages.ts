import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toCents } from "./admin-api";
import { db } from "./db";
import { ApiError } from "./http";

export const packageSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).nullish(),
    categoryId: z.string().min(1).nullish(),
    type: z.enum(["ONE_TIME", "SUBSCRIPTION", "WALLET_TOPUP"]),
    priceEuros: z.number().positive().max(100_000),
    billingInterval: z.enum(["DAY", "WEEK", "MONTH", "YEAR"]).nullish(),
    billingIntervalCount: z.number().int().min(1).max(36).default(1),
    walletCreditEuros: z.number().positive().max(100_000).nullish(),
    active: z.boolean().default(true),
    serverIds: z.array(z.string().min(1)).max(100).default([]),
  })
  .refine((p) => p.type !== "SUBSCRIPTION" || p.billingInterval, {
    message: "Un abonnement requiert une période de facturation",
    path: ["billingInterval"],
  });

export type PackageInput = z.infer<typeof packageSchema>;

/** Vérifie que catégorie et serveurs appartiennent bien à la boutique, puis construit les données Prisma. */
export async function buildPackageData(storeId: string, p: PackageInput) {
  if (p.categoryId && !(await db.category.findFirst({ where: { id: p.categoryId, storeId } }))) {
    throw new ApiError(422, "Catégorie invalide", "category_invalid");
  }
  const count = await db.gameServer.count({ where: { id: { in: p.serverIds }, storeId } });
  if (count !== new Set(p.serverIds).size) throw new ApiError(422, "Serveur cible invalide", "server_invalid");

  const data = {
    name: p.name,
    description: p.description || null,
    categoryId: p.categoryId || null,
    type: p.type,
    priceCents: toCents(p.priceEuros),
    billingInterval: p.type === "SUBSCRIPTION" ? p.billingInterval! : null,
    billingIntervalCount: p.type === "SUBSCRIPTION" ? p.billingIntervalCount : 1,
    walletCreditCents: p.type === "WALLET_TOPUP" ? toCents(p.walletCreditEuros ?? p.priceEuros) : null,
    active: p.active,
  } satisfies Prisma.PackageUncheckedUpdateInput;
  return { data, serverIds: [...new Set(p.serverIds)] };
}
