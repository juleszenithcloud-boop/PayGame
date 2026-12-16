"use client";

import { useState } from "react";
import { btnDanger, btnGhost, input, label } from "./ui";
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
      <p className="font-heading text-sm font-semibold text-accent">Commandes serveur</p>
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
              <button type="button" disabled={busy} className={btnDanger} onClick={() => call(`commands/${c.id}`, "DELETE")}>Supprimer</button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid gap-2 sm:grid-cols-[9rem_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await call(`packages/${packageId}/commands`, "POST", { trigger, command, requireOnline })) setCommand("");
        }}
      >
        <div>
          <label htmlFor={`trg-${packageId}`} className={label}>Déclencheur</label>
          <select id={`trg-${packageId}`} value={trigger} onChange={(e) => setTrigger(e.target.value as Trigger)} className={input}>
            {Object.entries(TRIGGERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`cmd-${packageId}`} className={label}>Commande</label>
          <input id={`cmd-${packageId}`} required maxLength={500} value={command} onChange={(e) => setCommand(e.target.value)} placeholder='ulx adduserid "{steamid}" vip' className={`${input} font-mono`} />
        </div>
        <div className="flex items-end gap-3">
          <label className="flex items-center gap-1.5 pb-2 text-xs">
            <input type="checkbox" checked={requireOnline} onChange={(e) => setRequireOnline(e.target.checked)} />
            En ligne
          </label>
          <button type="submit" disabled={busy} className={btnGhost}>Ajouter</button>
        </div>
      </form>
      <ErrorLine error={error} />
    </div>
  );
}
