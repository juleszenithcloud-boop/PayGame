"use client";

import { Bitcoin, CircleDollarSign, CreditCard, Power } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorLine, useAdminApi } from "./use-api";

export interface GatewayRow {
  id: "STRIPE" | "PAYPAL" | "CRYPTO";
  label: string;
  enabled: boolean;
  configured: boolean;
  hint: string;
}

const ICONS = { STRIPE: CreditCard, PAYPAL: CircleDollarSign, CRYPTO: Bitcoin };

export function GatewayToggles({ rows }: { rows: GatewayRow[] }) {
  const { call, busy, error } = useAdminApi();
  const toggle = (row: GatewayRow) =>
    call("store", "PATCH", {
      enabledGateways: rows.filter((r) => (r.id === row.id ? !r.enabled : r.enabled)).map((r) => r.id),
    });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((r) => {
          const Icon = ICONS[r.id];
          return (
            <Card key={r.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-lg bg-primary/15 text-primary"><Icon className="size-5" aria-hidden /></span>
                <Badge variant={r.configured ? "success" : "warning"}>{r.configured ? "Configuré" : "Non configuré"}</Badge>
              </div>
              <p className="font-heading font-bold text-accent">{r.label}</p>
              <p className="flex-1 text-xs text-muted-foreground">{r.configured ? "Prêt à encaisser." : `Dans .env : ${r.hint}.`}</p>
              <Button variant={r.enabled ? "default" : "outline"} disabled={busy} aria-pressed={r.enabled} onClick={() => toggle(r)}>
                <Power /> {r.enabled ? "Activé" : "Désactivé"}
              </Button>
            </Card>
          );
        })}
      </div>
      <ErrorLine error={error} />
    </div>
  );
}
