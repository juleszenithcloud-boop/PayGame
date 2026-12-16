import { cryptoProvider } from "@/lib/providers/crypto";
import { handleWebhook } from "@/lib/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: Request) => handleWebhook(cryptoProvider, req);
