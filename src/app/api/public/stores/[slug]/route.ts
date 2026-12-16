import { getCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ApiError, handleError, json } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Catalogue et apparence d'une boutique, pour un front hébergé ailleurs. Aucune donnée privée. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    rateLimit(req, "public-store", 60);
    const store = await getCatalog((await params).slug);
    if (!store) throw new ApiError(404, "Boutique introuvable", "not_found");
    const appearance = await db.store.findUniqueOrThrow({
      where: { id: store.id },
      select: { accentColor: true, logoUrl: true, bannerUrl: true, headline: true, tagline: true },
    });
    return json({ store, appearance });
  } catch (err) {
    return handleError(err);
  }
}
