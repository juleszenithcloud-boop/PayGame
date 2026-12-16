"use client";

import { useState } from "react";
import { Button, Check, Field, Input, Notice, Panel, Select } from "@/components/ui/kit";
import { useApi } from "./use-api";

const GAMES = { GMOD: "Garry's Mod", FIVEM: "FiveM", MINECRAFT: "Minecraft", RUST: "Rust" };
const num = (s: string) => Number(s.replace(",", "."));

/** Secret affiché une seule fois : il n'existe qu'en mémoire du navigateur. */
function Secret({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="space-y-2 rounded-md border border-amber bg-bg p-3">
      <p className="text-sm font-medium">
        {title} <span className="text-amber">(affiché une seule fois)</span>
      </p>
      <code className="block break-all text-xs">{value}</code>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="solid" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); }}>
          {copied ? "Copié" : "Copier"}
        </Button>
        <Button size="sm" onClick={onClose}>J'ai sauvegardé</Button>
      </div>
    </div>
  );
}

export function StoreSetup() {
  const { call, busy, error } = useApi();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  return (
    <Panel title="Créer votre boutique" className="max-w-md">
      <form className="space-y-3 p-4" onSubmit={async (e) => { e.preventDefault(); await call("store", "POST", { name, slug }); }}>
        <Field label="Nom">
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Slug" hint="Adresse : /?store=slug">
          <Input required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className="font-mono" />
        </Field>
        {error && <Notice>{error}</Notice>}
        <Button type="submit" variant="solid" disabled={busy}>Créer</Button>
      </form>
    </Panel>
  );
}

export function ServerCreate() {
  const { call, busy, error } = useApi();
  const [name, setName] = useState("");
  const [game, setGame] = useState("GMOD");
  const [key, setKey] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await call<{ apiKey: string }>("servers", "POST", { name, game });
    if (res) {
      setKey(res.apiKey);
      setName("");
    }
  }

  return (
    <Panel title="Ajouter un serveur">
      <div className="space-y-3 p-4">
        {key && <Secret key={key} title="Clé API du serveur" value={key} onClose={() => setKey(null)} />}
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_12rem_auto]" onSubmit={submit}>
          <Field label="Nom">
            <Input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="DarkRP #1" />
          </Field>
          <Field label="Jeu">
            <Select value={game} onChange={(e) => setGame(e.target.value)}>
              {Object.entries(GAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Button type="submit" variant="solid" disabled={busy}>Créer</Button>
        </form>
        {error && <Notice>{error}</Notice>}
      </div>
    </Panel>
  );
}

export function ServerKeyActions({ id, name, revoked }: { id: string; name: string; revoked: boolean }) {
  const { call, busy, error } = useApi();
  const [key, setKey] = useState<string | null>(null);

  async function regenerate() {
    if (!window.confirm(`Régénérer la clé de « ${name} » ? L'ancienne cessera de fonctionner.`)) return;
    const res = await call<{ apiKey: string }>(`servers/${id}`, "PATCH", { action: "regenerate" });
    if (res) setKey(res.apiKey);
  }

  async function revoke() {
    if (window.confirm(`Révoquer la clé de « ${name} » ?`)) await call(`servers/${id}`, "PATCH", { action: "revoke" });
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" disabled={busy} onClick={regenerate}>Régénérer</Button>
        {!revoked && <Button size="sm" variant="danger" disabled={busy} onClick={revoke}>Révoquer</Button>}
      </div>
      {error && <p className="text-xs text-bad">{error}</p>}
      {key && (
        <div className="max-w-xs text-left">
          <Secret key={key} title="Nouvelle clé" value={key} onClose={() => setKey(null)} />
        </div>
      )}
    </div>
  );
}

export function CouponForm() {
  const { call, busy, error } = useApi();
  const empty = { code: "", kind: "percent", value: "", maxUses: "", expiresAt: "" };
  const [v, setV] = useState(empty);
  const set = (k: keyof typeof empty, value: string) => setV((p) => ({ ...p, [k]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await call("coupons", "POST", {
      code: v.code,
      ...(v.kind === "percent" ? { percentOff: num(v.value) } : { amountOffEuros: num(v.value) }),
      maxUses: v.maxUses ? Number(v.maxUses) : null,
      expiresAt: v.expiresAt || null,
    });
    if (ok) setV({ ...empty, kind: v.kind });
  }

  return (
    <form className="grid grid-cols-2 gap-3 p-4" onSubmit={submit}>
      <Field label="Code" className="col-span-2">
        <Input required value={v.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className="font-mono uppercase" />
      </Field>
      <Field label="Remise">
        <Select value={v.kind} onChange={(e) => set("kind", e.target.value)}>
          <option value="percent">en %</option>
          <option value="amount">en €</option>
        </Select>
      </Field>
      <Field label="Valeur">
        <Input required inputMode="decimal" value={v.value} onChange={(e) => set("value", e.target.value)} className="font-mono" />
      </Field>
      <Field label="Utilisations max">
        <Input type="number" min={1} value={v.maxUses} onChange={(e) => set("maxUses", e.target.value)} className="font-mono" />
      </Field>
      <Field label="Expire le">
        <Input type="date" value={v.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} className="font-mono" />
      </Field>
      <div className="col-span-2 space-y-2">
        {error && <Notice>{error}</Notice>}
        <Button type="submit" variant="solid" disabled={busy}>Créer le code promo</Button>
      </div>
    </form>
  );
}

export function CreatorForm() {
  const { call, busy, error } = useApi();
  const [code, setCode] = useState("");
  const [commission, setCommission] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await call("creator-codes", "POST", { code, commissionPercent: num(commission) })) {
      setCode("");
      setCommission("");
    }
  }

  return (
    <form className="grid grid-cols-2 gap-3 p-4" onSubmit={submit}>
      <Field label="Code">
        <Input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono uppercase" />
      </Field>
      <Field label="Commission (%)">
        <Input required inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value)} className="font-mono" />
      </Field>
      <div className="col-span-2 space-y-2">
        {error && <Notice>{error}</Notice>}
        <Button type="submit" variant="solid" disabled={busy}>Créer le code créateur</Button>
      </div>
    </form>
  );
}

export function GatewayList({ rows }: { rows: { id: string; label: string; enabled: boolean; configured: boolean; hint: string }[] }) {
  const { call, busy, error } = useApi();
  const toggle = (id: string) =>
    call("store", "PATCH", { enabledGateways: rows.filter((x) => (x.id === id ? !x.enabled : x.enabled)).map((x) => x.id) });
  return (
    <Panel>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm font-medium">{r.label}</p>
              <p className="break-words text-xs text-dim">{r.configured ? "Configuré" : `Non configuré : ${r.hint}`}</p>
            </div>
            <Button size="sm" aria-pressed={r.enabled} variant={r.enabled ? "solid" : "quiet"} disabled={busy} onClick={() => toggle(r.id)}>
              {r.enabled ? "Activé" : "Désactivé"}
            </Button>
          </li>
        ))}
      </ul>
      {error && <div className="border-t border-line p-4"><Notice>{error}</Notice></div>}
    </Panel>
  );
}

export function ApiKeyForm() {
  const { call, busy, error } = useApi();
  const [name, setName] = useState("");
  const [key, setKey] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await call<{ apiKey: string }>("api-keys", "POST", { name });
    if (res) {
      setKey(res.apiKey);
      setName("");
    }
  }

  return (
    <div className="space-y-3 p-4">
      {key && <Secret key={key} title="Clé API v1" value={key} onClose={() => setKey(null)} />}
      <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <Field label="Nom de la clé" className="flex-1 basis-40">
          <Input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Bot Discord" />
        </Field>
        <Button type="submit" variant="solid" disabled={busy}>Créer</Button>
      </form>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}

export function WebhookForm({ events }: { events: readonly string[] }) {
  const { call, busy, error } = useApi();
  const [url, setUrl] = useState("");
  const [selected, setSelected] = useState<string[]>([...events]);
  const [secret, setSecret] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await call<{ secret: string }>("webhooks", "POST", { url, events: selected });
    if (res) {
      setSecret(res.secret);
      setUrl("");
    }
  }

  return (
    <div className="space-y-3 p-4">
      {secret && <Secret key={secret} title="Secret de signature" value={secret} onClose={() => setSecret(null)} />}
      <form className="space-y-3" onSubmit={submit}>
        <Field label="URL de destination">
          <Input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://bot.example.com/paygame" className="font-mono" />
        </Field>
        <div className="grid gap-2 sm:grid-cols-2">
          {events.map((ev) => (
            <Check
              key={ev}
              label={<code className="break-all text-xs">{ev}</code>}
              checked={selected.includes(ev)}
              onChange={(e) => setSelected(e.target.checked ? [...selected, ev] : selected.filter((x) => x !== ev))}
            />
          ))}
        </div>
        {error && <Notice>{error}</Notice>}
        <Button type="submit" variant="solid" disabled={busy || selected.length === 0}>Ajouter le webhook</Button>
      </form>
    </div>
  );
}
