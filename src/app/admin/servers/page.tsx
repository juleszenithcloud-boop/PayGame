import { ServerCreate, ServerKeyActions, StoreSetup } from "@/components/admin/forms";
import { Dot, Empty, PageTitle, Panel } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const GAMES = { GMOD: "Garry's Mod", FIVEM: "FiveM", MINECRAFT: "Minecraft", RUST: "Rust" };

export default async function AdminServersPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;
  const servers = await db.gameServer.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "asc" } });
  const now = Date.now();

  return (
    <>
      <PageTitle title="Serveurs de jeux" sub="Chaque serveur récupère ses livraisons avec sa propre clé." />
      <Panel>
        {servers.length === 0 ? (
          <Empty title="Aucun serveur">Créez un serveur pour obtenir sa clé, puis installez le connecteur.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {servers.map((s) => {
              const online = s.online && !!s.lastSeenAt && now - s.lastSeenAt.getTime() < 120_000;
              return (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="break-words text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-dim">
                      {GAMES[s.game]} · clé <code>…{s.apiKeyHint}</code> · vu : {s.lastSeenAt?.toLocaleString("fr-FR") ?? "jamais"}
                    </p>
                    <Dot tone={s.revokedAt ? "text-bad" : online ? "text-ok" : "text-dim"}>
                      {s.revokedAt ? "Révoqué" : online ? "En ligne" : "Hors ligne"}
                    </Dot>
                  </div>
                  <ServerKeyActions id={s.id} name={s.name} revoked={!!s.revokedAt} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <ServerCreate />
    </>
  );
}
