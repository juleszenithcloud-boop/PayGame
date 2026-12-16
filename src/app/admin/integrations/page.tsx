import { History, KeyRound, Webhook } from "lucide-react";
import { ActionButton, ApiKeyForm, WebhookForm } from "@/components/admin/integrations";
import { StoreSetup } from "@/components/admin/store-setup";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { StatusBadge } from "@/components/ui/status-badge";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { WEBHOOK_EVENTS } from "@/lib/engine/webhooks-out";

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
    <>
      <PageHeader title="Intégrations" description="Branchez un bot, un overlay ou votre site à la boutique." />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle><KeyRound /> Clés API v1</CardTitle>
            <CardDescription>Lecture des packs, commandes d'un joueur et statistiques.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ApiKeyForm />
            {keys.length === 0 ? (
              <EmptyState className="rounded-lg border border-dashed border-border" icon={KeyRound} title="Aucune clé API" description="Créez une clé, puis envoyez-la dans l'en-tête Authorization: Bearer." />
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {keys.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-accent">
                        <span className="truncate">{k.name}</span>
                        {k.revokedAt && <Badge variant="danger">Révoquée</Badge>}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">…{k.keyHint} · utilisée : {fmt(k.lastUsedAt)}</p>
                    </div>
                    {!k.revokedAt && <ActionButton path={`api-keys/${k.id}`} method="DELETE" label="Révoquer" confirmText={`Révoquer « ${k.name} » ?`} danger />}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle><Webhook /> Webhooks sortants</CardTitle>
            <CardDescription>Notifications signées HMAC lors des paiements et livraisons.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <WebhookForm events={WEBHOOK_EVENTS} />
            {endpoints.length === 0 ? (
              <EmptyState className="rounded-lg border border-dashed border-border" icon={Webhook} title="Aucun webhook" description="Ajoutez une URL pour être prévenu dès qu'une commande est payée ou livrée." />
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {endpoints.map((e) => (
                  <li key={e.id} className="space-y-2 px-3 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-all font-mono text-xs">{e.url}</p>
                      <Badge variant={e.active ? "success" : "neutral"}>{e.active ? "Actif" : "Inactif"}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-[11px] text-muted-foreground">{e.events.join(" · ")}</p>
                      <div className="flex gap-2">
                        <ActionButton path={`webhooks/${e.id}`} method="PATCH" body={{ active: !e.active }} label={e.active ? "Désactiver" : "Activer"} />
                        <ActionButton path={`webhooks/${e.id}`} method="DELETE" label="Supprimer" confirmText="Supprimer ce webhook et son journal ?" danger />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle><History /> Journal des envois</CardTitle></CardHeader>
        {deliveries.length === 0 ? (
          <EmptyState icon={History} title="Aucun envoi" description="Les tentatives d'envoi et leurs réponses apparaîtront ici." />
        ) : (
          <ul className="mt-4 divide-y divide-border border-t border-border">
            {deliveries.map((d) => (
              <li key={d.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <StatusBadge status={d.status} />
                    <span className="font-mono">{d.event}</span>
                    <span className="break-all text-xs text-muted-foreground">→ {d.endpoint.url}</span>
                  </div>
                  {d.status === "FAILED" && <ActionButton path={`webhook-deliveries/${d.id}`} method="POST" label="Relancer" />}
                </div>
                <ul className="mt-1 font-mono text-[11px] text-muted-foreground">
                  {d.logs.map((l) => <li key={l.id}>{fmt(l.createdAt)} · {l.error ?? `HTTP ${l.httpStatus}`} · {l.durationMs} ms</li>)}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
