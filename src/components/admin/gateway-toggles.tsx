"use client";

import { btnAmber, btnGhost } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

export interface GatewayRow {
  id: "STRIPE" | "PAYPAL" | "CRYPTO";
  label: string;
  enabled: boolean;
  configured: boolean;
  hint: string;
}

export function GatewayToggles({ rows }: { rows: GatewayRow[] }) {
  const { call, busy, error } = useAdminApi();
  const toggle = (row: GatewayRow) =>
    call("store", "PATCH", {
      enabledGateways: rows.filter((r) => (r.id === row.id ? !r.enabled : r.enabled)).map((r) => r.id),
    });
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="font-heading font-semibold text-accent">{r.label}</p>
              <p className="text-xs text-muted-foreground">
                <span className={`font-mono ${r.configured ? "text-primary" : "text-destructive"}`}>{r.configured ? "configuré" : "non configuré"}</span>
                {!r.configured && ` · ${r.hint}`}
              </p>
            </div>
            <button type="button" disabled={busy} aria-pressed={r.enabled} onClick={() => toggle(r)} className={r.enabled ? btnAmber : btnGhost}>
              {r.enabled ? "Activé" : "Désactivé"}
            </button>
          </li>
        ))}
      </ul>
      <ErrorLine error={error} />
    </div>
  );
}
