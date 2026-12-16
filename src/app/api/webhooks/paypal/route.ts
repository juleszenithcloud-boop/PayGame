import { paypalProvider } from "@/lib/providers/paypal";
import { handleWebhook } from "@/lib/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: Request) => handleWebhook(paypalProvider, req);
