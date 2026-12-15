import { z } from "zod";
import { Prisma } from "@prisma/client";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";
import { codeField } from "@/lib/admin-schemas";

export const runtime = "nodejs";

const schema = z.object({ code: codeField, commissionPercent: z.number().min(0).max(100) });

export const POST = admin(async (req) => {
  const store = await requireStore();
  const b = schema.parse(await readJson(req));
  try {
    const code = await db.creatorCode.create({
      data: { storeId: store.id, code: b.code, commissionPercent: b.commissionPercent.toFixed(2) },
    });
    return json({ id: code.id }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ApiError(409, "Ce code existe déjà", "code_exists");
    }
    throw err;
  }
});
