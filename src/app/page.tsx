import { Landing } from "@/components/landing/landing";
import { Shop } from "@/components/shop/shop";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Empty, Notice, Panel } from "@/components/ui/kit";
import { db } from "@/lib/db";
import { getCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: ref } = await searchParams;
  const requested = ref?.trim();
  // Sans boutique demandée : la page d'accueil. Les boutiques restent sur /?store=slug.
  if (!requested) return <Landing />;

  let store = null;
  let failed = false;
  try {
    store = await getCatalog(requested);
  } catch (err) {
    console.error("[catalog]", err);
    failed = true;
  }

  if (store) {
    const look = await db.store.findUniqueOrThrow({
      where: { id: store.id },
      select: { accentColor: true, logoUrl: true, bannerUrl: true, headline: true, tagline: true, customCss: true, emailEnabled: true },
    });
    return <Shop store={store} current={ref} look={look} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader store={ref} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">
        {failed ? (
          <Notice>Impossible de charger le catalogue. Vérifiez que la base de données est démarrée.</Notice>
        ) : (
          <Panel>
            <Empty title="Boutique introuvable">Aucune boutique « {requested} ».</Empty>
          </Panel>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
