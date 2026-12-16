"use client";

import { useState } from "react";
import { btnDanger, btnGhost, btnPrimary, card, input, label } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

function Secret({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  return (
    <div role="status" className="rounded-lg border-2 border-secondary bg-card p-4">
      <p className="font-heading font-bold text-accent">{title}</p>
      <p className="mb-2 text-xs text-muted-foreground">Affiché une seule fois : copiez-le maintenant.</p>
      <code className="block break-all rounded-md bg-muted px-3 py-2 font-mono text-sm">{value}</code>
      <button type="button" className={`${btnGhost} mt-2`} onClick={onClose}>J'ai copié</button>
    </div>
  );
}

export function ApiKeyForm() {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  const [key, setKey] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {key && <Secret title="Clé API v1" value={key} onClose={() => setKey(null)} />}
      <form
        className={`${card} flex flex-wrap items-end gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await call<{ apiKey: string }>("api-keys", "POST", { name });
          if (res) {
            setKey(res.apiKey);
            setName("");
          }
        }}
      >
        <div className="min-w-48 flex-1">
          <label htmlFor="key-name" className={label}>Nom de la clé</label>
          <input id="key-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Bot Discord" className={input} />
        </div>
        <button type="submit" disabled={busy} className={btnPrimary}>Créer une clé</button>
        <div className="w-full"><ErrorLine error={error} /></div>
      </form>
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
      {secret && <Secret title="Secret de signature" value={secret} onClose={() => setSecret(null)} />}
      <form
        className={`${card} space-y-3`}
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
          <label htmlFor="hook-url" className={label}>URL de destination</label>
          <input id="hook-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://bot.example.com/paygame" className={`${input} font-mono`} />
        </div>
        <fieldset className="flex flex-wrap gap-3">
          <legend className={label}>Événements</legend>
          {events.map((ev) => (
            <label key={ev} className="flex items-center gap-1.5 font-mono text-xs">
              <input type="checkbox" checked={selected.includes(ev)} onChange={(e) => setSelected(e.target.checked ? [...selected, ev] : selected.filter((x) => x !== ev))} />
              {ev}
            </label>
          ))}
        </fieldset>
        <ErrorLine error={error} />
        <button type="submit" disabled={busy || selected.length === 0} className={btnPrimary}>Ajouter le webhook</button>
      </form>
    </div>
  );
}

/** Bouton d'action générique avec confirmation optionnelle. */
export function ActionButton(props: { path: string; method: string; body?: unknown; label: string; confirmText?: string; danger?: boolean }) {
  const { call, busy, error } = useAdminApi();
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={busy}
        className={props.danger ? btnDanger : btnGhost}
        onClick={() => (!props.confirmText || confirm(props.confirmText)) && call(props.path, props.method, props.body)}
      >
        {props.label}
      </button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
