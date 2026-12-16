import { NextResponse } from "next/server";
import { z } from "zod";
import { isSecretValid } from "@/lib/admin-auth";
import { rateLimit } from "@/lib/rate-limit";
import { setSession } from "@/lib/admin-cookie";
import { db } from "@/lib/db";
import { ApiError, handleError, readJson } from "@/lib/http";
import { hashPassword } from "@/lib/password";

export const runtime = "nodejs";

const schema = z.object({
  username: z.string().trim().min(2).max(40),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "slug : a-z, 0-9 et tirets"),
  currency: z.string().regex(/^[A-Z]{3}$/).default("EUR"),
  installCode: z.string().max(200).optional(),
});

/** Crée un compte propriétaire et sa boutique vide. */
export async function POST(req: Request) {
  try {
    rateLimit(req, "register", 5);
    const body = schema.parse(await readJson(req));
    // MULTI_STORE=1 : chacun peut ouvrir sa boutique. Sinon, première installation seulement.
    const multi = process.env.MULTI_STORE === "1";
    const installed = !!(await db.store.findFirst({ select: { id: true } }));
    // En production, sans ce code, le premier visiteur pourrait s'approprier l'installation.
    if (!installed && process.env.NODE_ENV === "production" && !isSecretValid(body.installCode ?? ""))
      throw new ApiError(401, "Code d'installation incorrect (ADMIN_SECRET).", "unauthorized");

    const account = { name: body.username, passwordHash: hashPassword(body.password) };
    // Transaction sérialisable : deux inscriptions simultanées ne peuvent pas passer toutes les deux.
    const userId = await db.$transaction(
      async (tx) => {
        if (!multi && (await tx.store.findFirst({ select: { id: true } }))) throw new ApiError(409, "Une boutique existe déjà : connectez-vous.", "store_exists");
        const existing = await tx.user.findUnique({ where: { email: body.email } });
        // Un compte existant n'est jamais écrasé : ce serait une prise de contrôle.
        if (existing && (existing.passwordHash || installed)) throw new ApiError(409, "Cet e-mail est déjà utilisé", "email_taken");
        if (await tx.store.findUnique({ where: { slug: body.slug } })) throw new ApiError(409, "Cette adresse de boutique est déjà prise", "slug_taken");
        const owner = existing
          ? await tx.user.update({ where: { id: existing.id }, data: account })
          : await tx.user.create({ data: { email: body.email, ...account } });
        await tx.store.create({ data: { name: body.name, slug: body.slug, currency: body.currency, ownerId: owner.id } });
        return owner.id;
      },
      { isolationLevel: "Serializable" },
    );
    return setSession(NextResponse.json({ ok: true }), req, userId);
  } catch (err) {
    return handleError(err);
  }
}
