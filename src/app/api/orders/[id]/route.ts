import { ApiError, handleError, json } from "@/lib/http";
import { getPublicOrder } from "@/lib/order-status";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    rateLimit(req, "order-status", 60);
    const order = await getPublicOrder((await ctx.params).id);
    if (!order) throw new ApiError(404, "Commande introuvable", "not_found");
    return json(order, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleError(err);
  }
}
