import Link from "next/link";
import { BarChart3, CircleCheck, Download, PackagePlus, PieChart, Plug, TriangleAlert, Truck, Zap } from "lucide-react";
import { formatPrice } from "@/components/shop/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RetryButton } from "./retry-button";

export interface Day { label: string; cents: number }
export interface Share { label: string; value: number; color: string }
export interface FailedJob { id: string; player: string; server: string }

/** Revenus des 7 derniers jours : une colonne régulière par jour, montant écrit au-dessus. */
function RevenueBars({ days, currency }: { days: Day[]; currency: string }) {
  const week = days.slice(-7);
  const max = Math.max(...week.map((d) => d.cents), 1);
  const total = week.reduce((n, d) => n + d.cents, 0);
  const short = (cents: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(cents / 100);
  return (
    <Card>
      <CardHeader>
        <CardTitle><BarChart3 /> Revenus, 7 derniers jours</CardTitle>
        <p className="font-mono text-2xl font-bold text-accent">{formatPrice(total, currency)}</p>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-7 gap-2">
          {week.map((d) => (
            <li key={d.label} className="flex flex-col items-center gap-1.5" title={`${d.label} : ${formatPrice(d.cents, currency)}`}>
              <span className="font-mono text-xs font-semibold text-accent">{d.cents ? short(d.cents) : "–"}</span>
              <div className="flex h-28 w-full max-w-7 items-end overflow-hidden rounded-full bg-white/[0.04] ring-1 ring-inset ring-white/5" aria-hidden>
                <div className="w-full rounded-full bg-gradient-to-t from-primary to-violet shadow-glow" style={{ height: d.cents ? `${Math.max((d.cents / max) * 100, 18)}%` : 0 }} />
              </div>
              <span className="font-mono text-xs text-muted-foreground">{d.label.slice(0, 2)}</span>
              <span className="sr-only">{formatPrice(d.cents, currency)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Shares({ title, shares, empty }: { title: string; shares: Share[]; empty: string }) {
  const total = shares.reduce((n, s) => n + s.value, 0);
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-accent">{title}</p>
      {total === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      <ul className="space-y-2.5">
        {total > 0 && shares.map((s) => (
          <li key={s.label}>
            <p className="flex justify-between text-sm">
              <span className="font-medium text-accent">{s.label}</span>
              <span className="font-mono text-sm font-semibold text-accent">{s.value} · {Math.round((s.value / total) * 100)} %</span>
            </p>
            <div className="mt-1 h-2 rounded-full bg-muted">
              <div className={`h-full rounded-full ${s.color}`} style={{ width: `${(s.value / total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ActivityPanel({ days, currency, payments, deliveries, failed, failedTotal }: {
  days: Day[];
  currency: string;
  payments: Share[];
  deliveries: Share[];
  failed: FailedJob[];
  failedTotal: number;
}) {
  return (
    <div className="grid min-w-0 content-start gap-5 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
      <RevenueBars days={days} currency={currency} />

      <Card>
        <CardHeader><CardTitle><PieChart /> Répartition</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <Shares title="Paiements par moyen" shares={payments} empty="Aucun paiement encaissé." />
          <Shares title="Livraisons" shares={deliveries} empty="Aucune livraison." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle><Truck /> Livraisons à traiter</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {failed.length === 0 ? (
            <p className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-400">
              <CircleCheck className="size-4" aria-hidden /> Aucune livraison en échec.
            </p>
          ) : (
            failed.map((j) => (
              <div key={j.id} className="flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-accent"><TriangleAlert className="size-3.5 text-red-400" aria-hidden />{j.player}</p>
                  <p className="truncate text-sm text-muted-foreground">{j.server}</p>
                </div>
                <RetryButton jobId={j.id} />
              </div>
            ))
          )}
          {failedTotal > failed.length && <p className="text-xs text-muted-foreground">+ {failedTotal - failed.length} autre(s) dans Commandes.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle><Zap /> Actions rapides</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="secondary" className="justify-start" asChild><Link href="/admin/packages"><PackagePlus /> Gérer les packs</Link></Button>
          <Button variant="outline" className="justify-start" asChild><Link href="/admin/integrations"><Plug /> Configurer les intégrations</Link></Button>
          <Button variant="outline" className="justify-start" asChild><a href="/api/admin/export/orders" download><Download /> Exporter les commandes (CSV)</a></Button>
        </CardContent>
      </Card>
    </div>
  );
}
