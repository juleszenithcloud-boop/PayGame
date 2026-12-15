import { z } from "zod";
import { Prisma } from "@prisma/client";
import { admin, requireStore, toCents } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { codeField } from "@/lib/admin-schemas";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

const schema = z
  .object({
    code: codeField,
    percentOff: z.number().int().min(1).max(100).nullish(),
    amountOffEuros: z.number().positive().max(100_000).nullish(),
    maxUses: z.number().int().positive().nullish(),
    expiresAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullish(),
  })
  .refine((c) => !!c.percentOff !== !!c.amountOffEuros, { message: "Renseignez soit un pourcentage, soit un montant" });

export const POST = admin(async (req) => {
  const store = await requireStore();
  const b = schema.parse(await readJson(req));
  try {
    const coupon = await db.coupon.create({
      data: {
        storeId: store.id,
        code: b.code,
        percentOff: b.percentOff ?? null,
        amountOffCents: b.amountOffEuros ? toCents(b.amountOffEuros) : null,
        maxUses: b.maxUses ?? null,
        expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
      },
    });
    return json({ id: coupon.id }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ApiError(409, "Ce code existe déjà", "code_exists");
    }
    throw err;
  }
});
