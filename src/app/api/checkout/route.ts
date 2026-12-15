import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, clientIp, handleError, json, readJson } from "@/lib/http";
import { getProvider, type CheckoutLine } from "@/lib/providers";

export const runtime = "nodejs";

const bodySchema = z.object({
  storeId: z.string().min(1),
  gateway: z.enum(["STRIPE"]).default("STRIPE"),
  idempotencyKey: z.string().min(8).max(100).optional(),
  customerEmail: z.string().email().optional(),
  player: z
    .object({
      username: z.string().trim().min(1).max(32),
      steamId64: z.string().regex(/^\d{17}$/).optional(),
      license: z.string().regex(/^(license:)?[0-9a-f]{40}$/i).optional(),
      uuid: z.string().uuid().optional(),
    })
    .refine((p) => p.steamId64 || p.license || p.uuid, { message: "Un identifiant joueur est requis (steamId64, license ou uuid)" }),
  items: z
    .array(z.object({ packageId: z.string().min(1), quantity: z.number().int().min(1).max(99).default(1) }))
    .min(1)
    .max(30),
  couponCode: z.string().trim().min(1).max(40).optional(),
  creatorCode: z.string().trim().min(1).max(40).optional(),
});

const STRIPE_INTERVAL = { DAY: "day", WEEK: "week", MONTH: "month", YEAR: "year" } as const;

export async function POST(req: Request) {
  try {
    const body = bodySchema.parse(await readJson(req));
    const idempotencyKey = body.idempotencyKey ?? req.headers.get("idempotency-key");
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 100) {
      throw new ApiError(400, "Clé d'idempotence requise (champ idempotencyKey ou en-tête Idempotency-Key, 8-100 car.)", "idempotency_key_required");
    }

    const store = await db.store.findUnique({ where: { id: body.storeId } });
    if (!store) throw new ApiError(404, "Boutique introuvable", "store_not_found");

    // Rejeu : on retourne la commande existante au lieu d'en créer une seconde.
    let order = await db.order.findUnique({ where: { storeId_idempotencyKey: { storeId: store.id, idempotencyKey } } });

    if (!order) {
      // Agrège les quantités par package.
      const qty = new Map<string, number>();
      for (const i of body.items) qty.set(i.packageId, (qty.get(i.packageId) ?? 0) + i.quantity);

      const packages = await db.package.findMany({
        where: { id: { in: [...qty.keys()] }, storeId: store.id, active: true },
      });
      if (packages.length !== qty.size) throw new ApiError(422, "Un ou plusieurs packages sont indisponibles", "package_unavailable");

      const hasSub = packages.some((p) => p.type === "SUBSCRIPTION");
      if (hasSub && (packages.length > 1 || [...qty.values()][0] !== 1)) {
        throw new ApiError(422, "Un abonnement doit être acheté seul, en quantité 1", "subscription_alone");
      }
      if (packages.some((p) => p.currency !== store.currency)) {
        throw new ApiError(422, "Devise du package différente de celle de la boutique", "currency_mismatch");
      }

      const subtotal = packages.reduce((sum, p) => sum + p.priceCents * (qty.get(p.id) ?? 0), 0);

      const now = new Date();
      const coupon = body.couponCode
        ? await db.coupon.findUnique({ where: { storeId_code: { storeId: store.id, code: body.couponCode.toUpperCase() } } })
        : null;
      if (body.couponCode) {
        const valid =
          coupon?.active && (!coupon.expiresAt || coupon.expiresAt > now) && (coupon.maxUses === null || coupon.usedCount < coupon.maxUses);
        if (!coupon || !valid) throw new ApiError(422, "Code promo invalide", "coupon_invalid");
      }
      const creator = body.creatorCode
        ? await db.creatorCode.findUnique({ where: { storeId_code: { storeId: store.id, code: body.creatorCode.toUpperCase() } } })
        : null;
      if (body.creatorCode && !creator?.active) throw new ApiError(422, "Code créateur invalide", "creator_code_invalid");

      let discount = 0;
      if (coupon?.percentOff) discount = Math.floor((subtotal * coupon.percentOff) / 100);
      else if (coupon?.amountOffCents) discount = coupon.amountOffCents;
      discount = Math.min(discount, subtotal - 1); // Stripe refuse un total à 0
      discount = Math.max(discount, 0);

      const p = body.player;
      const identity = p.steamId64
        ? { storeId_steamId64: { storeId: store.id, steamId64: p.steamId64 } }
        : p.license
          ? { storeId_license: { storeId: store.id, license: p.license } }
          : { storeId_uuid: { storeId: store.id, uuid: p.uuid! } };
      const player = await db.player.upsert({
        where: identity,
        update: { username: p.username },
        create: { storeId: store.id, username: p.username, steamId64: p.steamId64, license: p.license, uuid: p.uuid },
      });

      try {
        order = await db.order.create({
          data: {
            storeId: store.id,
            playerId: player.id,
            idempotencyKey,
            gateway: body.gateway,
            subtotalCents: subtotal,
            discountCents: discount,
            totalCents: subtotal - discount,
            currency: store.currency,
            couponId: coupon?.id,
            creatorCodeId: creator?.id,
            customerEmail: body.customerEmail,
            ipAddress: clientIp(req),
            userAgent: req.headers.get("user-agent")?.slice(0, 512),
            items: {
              create: packages.map((pkg) => ({
                packageId: pkg.id,
                name: pkg.name,
                unitPriceCents: pkg.priceCents,
                quantity: qty.get(pkg.id) ?? 1,
              })),
            },
          },
        });
      } catch (err) {
        // Course entre deux requêtes avec la même clé : on récupère la gagnante.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          order = await db.order.findUnique({ where: { storeId_idempotencyKey: { storeId: store.id, idempotencyKey } } });
        } else throw err;
      }
      if (!order) throw new ApiError(500, "Création de commande impossible", "order_failed");
    }

    if (order.status !== "PENDING") throw new ApiError(409, "Cette commande est déjà traitée", "order_not_pending");
    if (order.paymentUrl) return json({ orderId: order.id, paymentUrl: order.paymentUrl });

    // Recharge les lignes depuis la commande (source de vérité, y compris au rejeu).
    const items = await db.orderItem.findMany({ where: { orderId: order.id }, include: { package: true } });
    const lines: CheckoutLine[] = items.map((i) => ({
      name: i.name,
      unitAmountCents: i.unitPriceCents,
      quantity: i.quantity,
      recurring:
        i.package.type === "SUBSCRIPTION" && i.package.billingInterval
          ? { interval: STRIPE_INTERVAL[i.package.billingInterval], intervalCount: i.package.billingIntervalCount }
          : undefined,
    }));

    const appUrl = env().APP_URL;
    const session = await getProvider(order.gateway).createCheckout({
      orderId: order.id,
      currency: order.currency,
      lines,
      discountCents: order.discountCents,
      customerEmail: order.customerEmail ?? undefined,
      successUrl: `${appUrl}/checkout/success?order=${order.id}`,
      cancelUrl: `${appUrl}/checkout/cancel?order=${order.id}`,
    });

    await db.order.update({ where: { id: order.id }, data: { gatewayRef: session.gatewayRef, paymentUrl: session.url } });
    return json({ orderId: order.id, paymentUrl: session.url }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
