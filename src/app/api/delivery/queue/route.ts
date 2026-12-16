import { z } from "zod";
import { claimJobs } from "@/lib/engine/delivery";
import { handleError, json } from "@/lib/http";
import { normalizeId } from "@/lib/player-identity";
import { authenticateServer } from "@/lib/server-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  // Identifiants (steamId64 / license / uuid) des joueurs actuellement connectés, séparés par des virgules.
  online: z.string().max(20_000).optional(),
});

export async function GET(req: Request) {
  try {
    const server = await authenticateServer(req);
    const url = new URL(req.url);
    const q = querySchema.parse(Object.fromEntries(url.searchParams));
    const onlineIds = new Set((q.online ?? "").split(",").map(normalizeId).filter(Boolean));

    const jobs = await claimJobs(server, onlineIds, q.limit);
    return json({ jobs });
  } catch (err) {
    return handleError(err);
  }
}
