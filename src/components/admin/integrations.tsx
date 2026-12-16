"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label } from "@/components/ui/input";
import { RevealSecret } from "./reveal-secret";
import { ErrorLine, useAdminApi } from "./use-api";

export function ApiKeyForm() {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  const [key, setKey] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {key && <RevealSecret key={key} title="Clé API v1" value={key} onClose={() => setKey(null)} />}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await call<{ apiKey: string }>("api-keys", "POST", { name });
          if (res) {
            setKey(res.apiKey);
            setName("");
          }
        }}
      >
        <Label htmlFor="key-name">Nom de la clé</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="key-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Bot Discord" className="min-w-40 flex-1" />
          <Button type="submit" disabled={busy}><Plus /> Créer une clé</Button>
        </div>
      </form>
      <ErrorLine error={error} />
    </div>
  );
}

export function WebhookForm({ events }: { events: readonly string[] }) {
  const { call, busy, error } = useAdminApi();
  const [url, setUrl] = useState("");
  const [selected, setSelected] = useState<string[]>([...events]);
  const [secret, setSecret] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {secret && <RevealSecret key={secret} title="Secret de signature" value={secret} onClose={() => setSecret(null)} />}
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await call<{ secret: string }>("webhooks", "POST", { url, events: selected });
          if (res) {
            setSecret(res.secret);
            setUrl("");
          }
        }}
      >
        <div>
          <Label htmlFor="hook-url">URL de destination</Label>
          <Input id="hook-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://bot.example.com/paygame" className="font-mono" />
        </div>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-1.5 text-xs font-semibold text-accent">Événements</legend>
          {events.map((ev) => (
            <label key={ev} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 font-mono text-xs has-[:checked]:border-primary/40 has-[:checked]:bg-primary/15">
              <Checkbox checked={selected.includes(ev)} onChange={(e) => setSelected(e.target.checked ? [...selected, ev] : selected.filter((x) => x !== ev))} />
              {ev}
            </label>
          ))}
        </fieldset>
        <ErrorLine error={error} />
        <Button type="submit" disabled={busy || selected.length === 0}><Plus /> Ajouter le webhook</Button>
      </form>
    </div>
  );
}

/** Bouton d'action générique avec confirmation optionnelle. */
export function ActionButton(props: { path: string; method: string; body?: unknown; label: string; confirmText?: string; danger?: boolean }) {
  const { call, busy, error } = useAdminApi();
  return (
    <span className="inline-flex flex-col items-end">
      <Button
        size="sm"
        variant={props.danger ? "destructive" : "outline"}
        disabled={busy}
        onClick={() => (!props.confirmText || confirm(props.confirmText)) && call(props.path, props.method, props.body)}
      >
        {props.label}
      </Button>
      {error && <span className="text-xs text-red-400">{error}</span>}
    </span>
  );
}
