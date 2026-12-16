import { stripeProvider } from "@/lib/providers/stripe";
import { handleWebhook } from "@/lib/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: Request) => handleWebhook(stripeProvider, req);
