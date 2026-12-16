import { ServerManager, type ServerRow } from "@/components/admin/server-manager";
import { StoreSetup } from "@/components/admin/store-setup";
import { PageHeader } from "@/components/ui/page";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export default async function AdminServersPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const servers = await db.gameServer.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "asc" } });
  const rows: ServerRow[] = servers.map((s) => ({
    id: s.id,
    name: s.name,
    game: s.game,
    apiKeyHint: s.apiKeyHint,
    online: s.online && !!s.lastSeenAt && Date.now() - s.lastSeenAt.getTime() < 120_000,
    revoked: !!s.revokedAt,
    lastSeenAt: s.lastSeenAt?.toISOString() ?? null,
  }));

  return (
    <>
      <PageHeader title="Serveurs de jeux" description="Chaque serveur récupère ses livraisons avec sa propre clé API." />
      <ServerManager servers={rows} />
    </>
  );
}
