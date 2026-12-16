import type { Store } from "@prisma/client";
import { isAdminRequest } from "./admin-auth";
import { db } from "./db";
import { ApiError, handleError } from "./http";

type Handler<P> = (req: Request, ctx: { params: P }) => Promise<Response>;

/** Enveloppe une route admin : authentification + gestion d'erreurs uniforme. */
export function admin<P = Record<string, never>>(fn: Handler<P>) {
  return async (req: Request, ctx: { params: Promise<P> }): Promise<Response> => {
    try {
      if (!(await isAdminRequest(req))) throw new ApiError(401, "Authentification admin requise", "unauthorized");
      return await fn(req, { params: await ctx.params });
    } catch (err) {
      return handleError(err);
    }
  };
}

/** L'admin gère la boutique la plus ancienne (monolithe mono-boutique pour l'instant). */
export async function getAdminStore(): Promise<Store | null> {
  return db.store.findFirst({ orderBy: { createdAt: "asc" } });
}

export async function requireStore(): Promise<Store> {
  const store = await getAdminStore();
  if (!store) throw new ApiError(409, "Créez d'abord une boutique", "no_store");
  return store;
}

export const toCents = (euros: number): number => Math.round(euros * 100);
