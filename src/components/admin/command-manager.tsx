"use client";

import { useState } from "react";
import { Plus, Terminal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

type Trigger = "PURCHASE" | "EXPIRATION" | "REFUND";
const TRIGGERS: Record<Trigger, string> = { PURCHASE: "Achat", EXPIRATION: "Expiration", REFUND: "Remboursement" };

export interface CommandRow {
  id: string;
  trigger: Trigger;
  command: string;
  requireOnline: boolean;
}

export function CommandManager({ packageId, commands }: { packageId: string; commands: CommandRow[] }) {
  const { call, busy, error } = useAdminApi();
  const [trigger, setTrigger] = useState<Trigger>("PURCHASE");
  const [command, setCommand] = useState("");
  const [requireOnline, setRequireOnline] = useState(false);

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 font-heading text-sm font-bold text-accent"><Terminal className="size-4 text-primary" aria-hidden /> Commandes serveur</p>
      <p className="text-xs text-muted-foreground">
        Placeholders : <code className="font-mono">{"{username} {steamid64} {steamid} {license} {uuid}"}</code>
      </p>
      {commands.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {commands.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs">{c.command}</p>
                <p className="text-xs text-muted-foreground">{TRIGGERS[c.trigger]}{c.requireOnline && " · joueur en ligne requis"}</p>
              </div>
              <Button variant="destructive" size="icon" aria-label={`Supprimer la commande ${c.command}`} disabled={busy} onClick={() => call(`commands/${c.id}`, "DELETE")}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await call(`packages/${packageId}/commands`, "POST", { trigger, command, requireOnline })) setCommand("");
        }}
      >
        <div>
          <Label htmlFor={`trg-${packageId}`}>Déclencheur</Label>
          <Select id={`trg-${packageId}`} value={trigger} onChange={(e) => setTrigger(e.target.value as Trigger)}>
            {Object.entries(TRIGGERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor={`cmd-${packageId}`}>Commande</Label>
          <Input id={`cmd-${packageId}`} required maxLength={500} value={command} onChange={(e) => setCommand(e.target.value)} placeholder='ulx adduserid "{steamid}" vip' className="font-mono" />
        </div>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          <label className="flex items-center gap-1.5 text-xs">
            <Checkbox checked={requireOnline} onChange={(e) => setRequireOnline(e.target.checked)} />
            Joueur en ligne requis
          </label>
          <Button type="submit" variant="outline" size="sm" disabled={busy}><Plus /> Ajouter</Button>
        </div>
      </form>
      <ErrorLine error={error} />
    </div>
  );
}
