import { z } from "zod";
import { admin, getAdminStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";
import { EXTERNAL_GATEWAYS } from "@/lib/providers";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "slug : a-z, 0-9 et tirets"),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).default("EUR"),
});

// Création de la boutique initiale (une seule dans l'admin actuel).
export const POST = admin(async (req) => {
  if (await getAdminStore()) throw new ApiError(409, "Une boutique existe déjà", "store_exists");
  const body = schema.parse(await readJson(req));
  const owner = await db.user.upsert({
    where: { email: "admin@paygame.local" },
    update: {},
    create: { email: "admin@paygame.local", name: "Admin" },
  });
  const store = await db.store.create({ data: { ...body, ownerId: owner.id } });
  return json({ id: store.id }, { status: 201 });
});

export const PATCH = admin(async (req) => {
  const store = await getAdminStore();
  if (!store) throw new ApiError(409, "Aucune boutique", "no_store");
  const body = z
    .object({
      name: schema.shape.name.optional(),
      enabledGateways: z.array(z.enum(EXTERNAL_GATEWAYS)).max(3).optional(),
    })
    .parse(await readJson(req));
  await db.store.update({ where: { id: store.id }, data: body });
  return json({ ok: true });
});
