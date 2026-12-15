import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { json, readJson } from "@/lib/http";
import { generateApiKey } from "@/lib/server-auth";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  game: z.enum(["GMOD", "FIVEM", "MINECRAFT", "RUST"]),
});

// La clé en clair n'est retournée qu'ici, une seule fois ; seul son hash HMAC est stocké.
export const POST = admin(async (req) => {
  const store = await requireStore();
  const body = schema.parse(await readJson(req));
  const { key, hash, hint } = generateApiKey();
  const server = await db.gameServer.create({
    data: { storeId: store.id, ...body, apiKeyHash: hash, apiKeyHint: hint },
  });
  return json({ id: server.id, apiKey: key }, { status: 201 });
});
