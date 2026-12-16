"use client";

import { useState } from "react";
import { Button, Check, Field, Input, Notice, Select, Textarea } from "@/components/ui/kit";
import { useApi } from "./use-api";

type Trigger = "PURCHASE" | "EXPIRATION" | "REFUND";
const TRIGGERS: Record<Trigger, string> = { PURCHASE: "Achat", EXPIRATION: "Expiration", REFUND: "Remboursement" };
const TYPES = { ONE_TIME: "Achat unique", SUBSCRIPTION: "Abonnement", WALLET_TOPUP: "Recharge wallet" };
const INTERVALS = { DAY: "Jour", WEEK: "Semaine", MONTH: "Mois", YEAR: "Année" };
const num = (s: string) => Number(s.replace(",", "."));

export interface PackageValues {
  id?: string;
  name: string;
  description: string;
  categoryId: string;
  type: keyof typeof TYPES;
  priceEuros: string;
  billingInterval: keyof typeof INTERVALS;
  billingIntervalCount: string;
  walletCreditEuros: string;
  active: boolean;
  serverIds: string[];
}

export function CategoryForm() {
  const { call, busy, error } = useApi();
  const [name, setName] = useState("");
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call("categories", "POST", { name })) setName(""); }}>
      <Input aria-label="Nouvelle catégorie" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle catégorie" className="min-w-0 flex-1" />
      <Button type="submit" disabled={busy}>Ajouter</Button>
      {error && <div className="w-full"><Notice>{error}</Notice></div>}
    </form>
  );
}

export function PackageForm({ initial, categories, servers }: {
  initial: PackageValues;
  categories: { id: string; name: string }[];
  servers: { id: string; name: string }[];
}) {
  const { call, busy, error } = useApi();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(false);
  const editing = !!initial.id;
  const set = <K extends keyof PackageValues>(k: K, value: PackageValues[K]) => {
    setSaved(false);
    setV((p) => ({ ...p, [k]: value }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await call(editing ? `packages/${initial.id}` : "packages", editing ? "PATCH" : "POST", {
      name: v.name,
      description: v.description || null,
      categoryId: v.categoryId || null,
      type: v.type,
      priceEuros: num(v.priceEuros),
      billingInterval: v.type === "SUBSCRIPTION" ? v.billingInterval : null,
      billingIntervalCount: Number(v.billingIntervalCount) || 1,
      walletCreditEuros: v.type === "WALLET_TOPUP" && v.walletCreditEuros ? num(v.walletCreditEuros) : null,
      active: v.active,
      serverIds: v.serverIds,
    });
    if (res) {
      setSaved(true);
      if (!editing) setV(initial);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Nom">
        <Input required maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field label="Description">
        <Textarea rows={2} maxLength={500} value={v.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Catégorie">
          <Select value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">Aucune</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={v.type} onChange={(e) => set("type", e.target.value as PackageValues["type"])}>
            {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Prix (€)">
          <Input required inputMode="decimal" value={v.priceEuros} onChange={(e) => set("priceEuros", e.target.value)} className="font-mono" />
        </Field>
        {v.type === "WALLET_TOPUP" && (
          <Field label="Crédit wallet (€)" hint="Vide = le prix">
            <Input inputMode="decimal" value={v.walletCreditEuros} onChange={(e) => set("walletCreditEuros", e.target.value)} className="font-mono" />
          </Field>
        )}
        {v.type === "SUBSCRIPTION" && (
          <div className="grid grid-cols-[5rem_1fr] gap-2">
            <Field label="Tous les">
              <Input type="number" min={1} max={36} value={v.billingIntervalCount} onChange={(e) => set("billingIntervalCount", e.target.value)} className="font-mono" />
            </Field>
            <Field label="Période">
              <Select value={v.billingInterval} onChange={(e) => set("billingInterval", e.target.value as PackageValues["billingInterval"])}>
                {Object.entries(INTERVALS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </Select>
            </Field>
          </div>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-[13px] text-dim">Serveurs cibles (aucun coché = tous)</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {servers.length === 0 && <span className="text-sm text-dim">Créez d'abord un serveur.</span>}
          {servers.map((s) => (
            <Check
              key={s.id}
              label={s.name}
              checked={v.serverIds.includes(s.id)}
              onChange={(e) => set("serverIds", e.target.checked ? [...v.serverIds, s.id] : v.serverIds.filter((x) => x !== s.id))}
            />
          ))}
        </div>
      </div>
      <Check label="Visible dans la boutique" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
      {error && <Notice>{error}</Notice>}
      <div className="flex items-center gap-3">
        <Button type="submit" variant="solid" disabled={busy}>{editing ? "Enregistrer" : "Créer le pack"}</Button>
        {saved && <span role="status" className="text-sm text-ok">Enregistré</span>}
      </div>
    </form>
  );
}

export function Commands({ packageId, commands }: {
  packageId: string;
  commands: { id: string; trigger: Trigger; command: string; requireOnline: boolean }[];
}) {
  const { call, busy, error } = useApi();
  const [trigger, setTrigger] = useState<Trigger>("PURCHASE");
  const [command, setCommand] = useState("");
  const [requireOnline, setRequireOnline] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await call(`packages/${packageId}/commands`, "POST", { trigger, command, requireOnline })) setCommand("");
  }

  return (
    <div className="space-y-3 border-t border-line pt-5">
      <h3 className="text-sm font-bold">Commandes serveur</h3>
      <p className="break-words text-xs text-dim">Variables : <code>{"{username} {steamid64} {steamid} {license} {uuid}"}</code></p>
      <ul className="space-y-2">
        {commands.map((c) => (
          <li key={c.id} className="flex items-start justify-between gap-3 rounded-md border border-line p-3">
            <div className="min-w-0">
              <code className="block break-all text-xs">{c.command}</code>
              <span className="text-xs text-dim">{TRIGGERS[c.trigger]}{c.requireOnline && " · joueur en ligne requis"}</span>
            </div>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => call(`commands/${c.id}`, "DELETE")}>Retirer</Button>
          </li>
        ))}
      </ul>
      <form className="space-y-3" onSubmit={add}>
        <Field label="Déclencheur">
          <Select value={trigger} onChange={(e) => setTrigger(e.target.value as Trigger)}>
            {Object.entries(TRIGGERS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Commande">
          <Input required maxLength={500} value={command} onChange={(e) => setCommand(e.target.value)} placeholder='ulx adduserid "{steamid}" vip' className="font-mono" />
        </Field>
        <Check label="Joueur en ligne requis" checked={requireOnline} onChange={(e) => setRequireOnline(e.target.checked)} />
        {error && <Notice>{error}</Notice>}
        <Button type="submit" disabled={busy}>Ajouter la commande</Button>
      </form>
    </div>
  );
}
