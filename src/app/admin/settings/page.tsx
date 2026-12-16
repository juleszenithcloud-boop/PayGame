import { GatewayList, StoreSetup } from "@/components/admin/forms";
import { PageTitle } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { getProvider } from "@/lib/providers";

const INFO = [
  { id: "STRIPE", label: "Stripe (carte)", hint: "renseignez STRIPE_SECRET_KEY" },
  { id: "PAYPAL", label: "PayPal", hint: "renseignez PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID" },
  { id: "CRYPTO", label: "Crypto (LTC / USDC)", hint: "renseignez CRYPTO_WEBHOOK_SECRET et une adresse ou CRYPTO_CHECKOUT_URL" },
] as const;

export default async function AdminSettingsPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;
  const rows = INFO.map((i) => ({ ...i, enabled: store.enabledGateways.includes(i.id), configured: getProvider(i.id).isConfigured() }));
  return (
    <>
      <PageTitle title="Moyens de paiement" sub="Proposé aux joueurs s'il est activé et configuré. Le solde wallet est toujours disponible." />
      <GatewayList rows={rows} />
    </>
  );
}
