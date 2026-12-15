import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { ApiError, json, readJson } from "@/lib/http";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  position: z.number().int().min(0).max(1000).default(0),
});

export const POST = admin(async (req) => {
  const store = await requireStore();
  const body = schema.parse(await readJson(req));
  const slug =
    body.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "categorie";
  if (await db.category.findUnique({ where: { storeId_slug: { storeId: store.id, slug } } })) {
    throw new ApiError(409, "Une catégorie similaire existe déjà", "category_exists");
  }
  const category = await db.category.create({ data: { storeId: store.id, name: body.name, slug, position: body.position } });
  return json({ id: category.id }, { status: 201 });
});
