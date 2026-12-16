import { ActionButton } from "@/components/admin/actions";
import { ApiKeyForm, StoreSetup, WebhookForm } from "@/components/admin/forms";
import { Dot, Empty, PageTitle, Panel, Status } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { WEBHOOK_EVENTS } from "@/lib/engine/webhooks-out";

const fmt = (d: Date | null) => d?.toLocaleString("fr-FR") ?? "jamais";

export default async function AdminIntegrationsPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;

  const [keys, endpoints, deliveries] = await Promise.all([
    db.apiKey.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" } }),
    db.webhookEndpoint.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" } }),
    db.webhookDelivery.findMany({
      where: { endpoint: { storeId: store.id } },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { endpoint: true, logs: { orderBy: { createdAt: "asc" } } },
    }),
  ]);

  return (
    <>
      <PageTitle title="Intégrations" sub="API en lecture et webhooks signés pour vos bots, overlays ou site." />
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel title="Clés API v1">
          <ApiKeyForm />
          <ul className="divide-y divide-line border-t border-line">
            {keys.length === 0 && (
              <li className="p-4 text-sm text-dim">Aucune clé. Une fois créée, envoyez-la dans <code>Authorization: Bearer</code>.</li>
            )}
            {keys.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{k.name}</p>
                  <p className="text-xs text-dim"><code>…{k.keyHint}</code> · utilisée : {fmt(k.lastUsedAt)}</p>
                </div>
                {k.revokedAt ? (
                  <span className="text-xs text-bad">Révoquée</span>
                ) : (
                  <ActionButton path={`api-keys/${k.id}`} method="DELETE" variant="danger" confirm={`Révoquer « ${k.name} » ?`}>Révoquer</ActionButton>
                )}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Webhooks sortants">
          <WebhookForm events={WEBHOOK_EVENTS} />
          <ul className="divide-y divide-line border-t border-line">
            {endpoints.length === 0 && <li className="p-4 text-sm text-dim">Aucun webhook configuré.</li>}
            {endpoints.map((e) => (
              <li key={e.id} className="space-y-2 px-4 py-3">
                <p className="break-all font-mono text-xs">{e.url}</p>
                <p className="break-words text-xs text-dim">{e.events.join(" · ")}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Dot tone={e.active ? "text-ok" : "text-dim"}>{e.active ? "Actif" : "Inactif"}</Dot>
                  <div className="flex gap-2">
                    <ActionButton path={`webhooks/${e.id}`} method="PATCH" body={{ active: !e.active }}>{e.active ? "Désactiver" : "Activer"}</ActionButton>
                    <ActionButton path={`webhooks/${e.id}`} method="DELETE" variant="danger" confirm="Supprimer ce webhook et son journal ?">Supprimer</ActionButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Journal des envois">
        {deliveries.length === 0 ? (
          <Empty title="Aucun envoi">Les tentatives et leurs réponses apparaîtront ici.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {deliveries.map((d) => (
              <li key={d.id} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-3">
                    <Status value={d.status} />
                    <code className="text-xs">{d.event}</code>
                  </span>
                  {d.status === "FAILED" && <ActionButton path={`webhook-deliveries/${d.id}`} method="POST">Relancer</ActionButton>}
                </div>
                <p className="break-all font-mono text-xs text-dim">{d.endpoint.url}</p>
                {d.logs.map((l) => (
                  <p key={l.id} className="break-words font-mono text-xs text-dim">{fmt(l.createdAt)} · {l.error ?? `HTTP ${l.httpStatus}`} · {l.durationMs} ms</p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
