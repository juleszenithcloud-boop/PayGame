import Link from "next/link";
import { RetryButton } from "./retry-button";
import { formatPrice } from "@/components/shop/format";
import { Card } from "@/components/ui/card";

export interface Day { label: string; cents: number }
export interface Share { label: string; value: number }
export interface FailedJob { id: string; player: string; server: string }

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="p-4">
      <h2 className="mb-2.5 font-heading text-sm font-bold text-accent">{title}</h2>
      {children}
    </section>
  );
}

function Rows({ rows, empty }: { rows: { label: string; value: string }[]; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="font-mono">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Résumé compact : uniquement des chiffres, aucun graphique. */
export function ActivityPanel({ days, currency, payments, deliveries, failed, failedTotal }: {
  days: Day[];
  currency: string;
  payments: Share[];
  deliveries: Share[];
  failed: FailedJob[];
  failedTotal: number;
}) {
  const sum = (n: number) => formatPrice(days.slice(-n).reduce((t, d) => t + d.cents, 0), currency);
  return (
    <Card className="min-w-0 divide-y divide-border xl:col-span-4">
      <Section title="Revenus">
        <Rows rows={[{ label: "Aujourd'hui", value: sum(1) }, { label: "7 derniers jours", value: sum(7) }, { label: "14 derniers jours", value: sum(14) }]} />
      </Section>
      <Section title="Paiements par moyen">
        <Rows rows={payments.map((s) => ({ label: s.label, value: String(s.value) }))} empty="Aucun paiement encaissé." />
      </Section>
      <Section title="Livraisons">
        <Rows rows={deliveries.map((s) => ({ label: s.label, value: String(s.value) }))} />
        {failed.length > 0 && (
          <ul className="mt-3 space-y-2 border-t border-border pt-3">
            {failed.map((j) => (
              <li key={j.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-accent">{j.player}</p>
                  <p className="break-words text-xs text-muted-foreground">{j.server}</p>
                </div>
                <RetryButton jobId={j.id} />
              </li>
            ))}
          </ul>
        )}
        {failedTotal > failed.length && <p className="mt-2 text-xs text-muted-foreground">+ {failedTotal - failed.length} autre(s) dans Commandes.</p>}
      </Section>
      <Section title="Raccourcis">
        <ul className="space-y-1.5 text-sm">
          <li><Link href="/admin/packages" className="text-blue-400 hover:underline">Gérer les packs</Link></li>
          <li><Link href="/admin/integrations" className="text-blue-400 hover:underline">Configurer les intégrations</Link></li>
          <li><a href="/api/admin/export/orders" download className="text-blue-400 hover:underline">Exporter les commandes (CSV)</a></li>
        </ul>
      </Section>
    </Card>
  );
}
