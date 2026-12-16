import { randomBytes } from "node:crypto";
import { z } from "zod";
import { admin, requireStore } from "@/lib/admin-api";
import { db } from "@/lib/db";
import { WEBHOOK_EVENTS } from "@/lib/engine/webhooks-out";
import { json, readJson } from "@/lib/http";

export const runtime = "nodejs";

const schema = z.object({
  url: z.string().url().max(500).refine((u) => /^https?:\/\//i.test(u), "URL http(s) requise"),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1),
});

export const POST = admin(async (req) => {
  const store = await requireStore();
  const body = schema.parse(await readJson(req));
  const secret = `whs_${randomBytes(32).toString("base64url")}`;
  const endpoint = await db.webhookEndpoint.create({ data: { storeId: store.id, url: body.url, events: [...new Set(body.events)], secret } });
  return json({ id: endpoint.id, secret }, { status: 201 });
});
