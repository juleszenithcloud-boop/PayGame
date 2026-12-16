import { ActionButton, ApiKeyForm, WebhookForm } from "@/components/admin/integrations";
import { StoreSetup } from "@/components/admin/store-setup";
import { sectionTitle } from "@/components/admin/ui";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { WEBHOOK_EVENTS } from "@/lib/engine/webhooks-out";

const list = "divide-y divide-border rounded-lg border border-border bg-card";
const row = "flex flex-wrap items-center justify-between gap-3 px-5 py-3";
const fmt = (d: Date | null) => (d ? d.toLocaleString("fr-FR") : "jamais");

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
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className={sectionTitle}>Clés API v1</h1>
        <ApiKeyForm />
        <ul className={list}>
          {keys.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucune clé.</li>}
          {keys.map((k) => (
            <li key={k.id} className={row}>
              <div>
                <p className={`font-heading font-semibold ${k.revokedAt ? "text-muted-foreground line-through" : "text-accent"}`}>{k.name}</p>
                <p className="font-mono text-xs text-muted-foreground">…{k.keyHint} · dernière utilisation : {fmt(k.lastUsedAt)}</p>
              </div>
              {!k.revokedAt && <ActionButton path={`api-keys/${k.id}`} method="DELETE" label="Révoquer" confirmText={`Révoquer « ${k.name} » ?`} danger />}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className={sectionTitle}>Webhooks sortants</h2>
        <WebhookForm events={WEBHOOK_EVENTS} />
        <ul className={list}>
          {endpoints.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun webhook configuré.</li>}
          {endpoints.map((e) => (
            <li key={e.id} className={row}>
              <div className="min-w-0">
                <p className={`break-all font-mono text-sm ${e.active ? "" : "text-muted-foreground"}`}>{e.url}</p>
                <p className="text-xs text-muted-foreground">{e.events.join(" · ")}{!e.active && " · désactivé"}</p>
              </div>
              <div className="flex gap-2">
                <ActionButton path={`webhooks/${e.id}`} method="PATCH" body={{ active: !e.active }} label={e.active ? "Désactiver" : "Activer"} />
                <ActionButton path={`webhooks/${e.id}`} method="DELETE" label="Supprimer" confirmText="Supprimer ce webhook et son journal ?" danger />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionTitle}>Journal des envois</h2>
        <ul className={list}>
          {deliveries.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Aucun envoi.</li>}
          {deliveries.map((d) => (
            <li key={d.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <span className={`mr-2 rounded-sm px-2 py-0.5 font-mono text-xs ${d.status === "DELIVERED" ? "bg-primary text-primary-foreground" : d.status === "FAILED" ? "bg-destructive text-destructive-foreground" : "bg-muted"}`}>{d.status}</span>
                  <span className="font-mono">{d.event}</span> <span className="break-all text-xs text-muted-foreground">→ {d.endpoint.url}</span>
                </span>
                {d.status === "FAILED" && <ActionButton path={`webhook-deliveries/${d.id}`} method="POST" label="Relancer" />}
              </div>
              <ul className="mt-1 font-mono text-xs text-muted-foreground">
                {d.logs.map((l) => (
                  <li key={l.id}>{fmt(l.createdAt)} · {l.error ?? `HTTP ${l.httpStatus}`} · {l.durationMs} ms</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
