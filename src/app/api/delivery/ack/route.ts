import { z } from "zod";
import { ackJob } from "@/lib/engine/delivery";
import { handleError, json, readJson } from "@/lib/http";
import { authenticateServer } from "@/lib/server-auth";

export const runtime = "nodejs";

const bodySchema = z.object({
  jobId: z.string().min(1),
  success: z.boolean(),
  // Preuve d'exécution : sortie console / résultat renvoyé par le serveur de jeu.
  log: z.string().trim().min(1).max(4000),
});

export async function POST(req: Request) {
  try {
    const server = await authenticateServer(req);
    const body = bodySchema.parse(await readJson(req));
    const result = await ackJob(server, body);
    return json(result);
  } catch (err) {
    return handleError(err);
  }
}
