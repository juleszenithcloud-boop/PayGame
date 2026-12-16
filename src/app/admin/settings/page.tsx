import { GatewayToggles, type GatewayRow } from "@/components/admin/gateway-toggles";
import { StoreSetup } from "@/components/admin/store-setup";
import { sectionTitle } from "@/components/admin/ui";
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

  const rows: GatewayRow[] = INFO.map((i) => ({
    ...i,
    enabled: store.enabledGateways.includes(i.id),
    configured: getProvider(i.id).isConfigured(),
  }));

  return (
    <div>
      <h1 className={sectionTitle}>Moyens de paiement</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Un moyen de paiement n'est proposé aux joueurs que s'il est activé et configuré. Le solde wallet est toujours disponible.
      </p>
      <GatewayToggles rows={rows} />
    </div>
  );
}
