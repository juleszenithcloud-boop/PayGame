"use client";

import { useState } from "react";
import { Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

type PkgType = "ONE_TIME" | "SUBSCRIPTION" | "WALLET_TOPUP";
type Interval = "DAY" | "WEEK" | "MONTH" | "YEAR";

export interface PackageFormValues {
  id?: string;
  name: string;
  description: string;
  categoryId: string;
  type: PkgType;
  priceEuros: string;
  billingInterval: Interval;
  billingIntervalCount: string;
  walletCreditEuros: string;
  active: boolean;
  serverIds: string[];
}

export const EMPTY_PACKAGE: PackageFormValues = {
  name: "",
  description: "",
  categoryId: "",
  type: "ONE_TIME",
  priceEuros: "",
  billingInterval: "MONTH",
  billingIntervalCount: "1",
  walletCreditEuros: "",
  active: true,
  serverIds: [],
};

const TYPES: Record<PkgType, string> = { ONE_TIME: "Achat unique", SUBSCRIPTION: "Abonnement récurrent", WALLET_TOPUP: "Recharge wallet" };
const INTERVALS: Record<Interval, string> = { DAY: "Jour", WEEK: "Semaine", MONTH: "Mois", YEAR: "Année" };

export function PackageForm({
  initial,
  categories,
  servers,
}: {
  initial: PackageFormValues;
  categories: { id: string; name: string }[];
  servers: { id: string; name: string }[];
}) {
  const { call, busy, error } = useAdminApi();
  const [v, setV] = useState(initial);
  const editing = !!initial.id;
  const set = <K extends keyof PackageFormValues>(k: K, value: PackageFormValues[K]) => setV((p) => ({ ...p, [k]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name: v.name,
      description: v.description || null,
      categoryId: v.categoryId || null,
      type: v.type,
      priceEuros: Number(v.priceEuros.replace(",", ".")),
      billingInterval: v.type === "SUBSCRIPTION" ? v.billingInterval : null,
      billingIntervalCount: Number(v.billingIntervalCount) || 1,
      walletCreditEuros: v.type === "WALLET_TOPUP" && v.walletCreditEuros ? Number(v.walletCreditEuros.replace(",", ".")) : null,
      active: v.active,
      serverIds: v.serverIds,
    };
    const res = await call(editing ? `packages/${initial.id}` : "packages", editing ? "PATCH" : "POST", body);
    if (res && !editing) setV(EMPTY_PACKAGE);
  }

  const id = initial.id ?? "new";
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`n-${id}`}>Nom</Label>
          <Input id={`n-${id}`} required maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div>
          <Label htmlFor={`c-${id}`}>Catégorie</Label>
          <Select id={`c-${id}`} value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">— Aucune —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor={`d-${id}`}>Description</Label>
        <Textarea id={`d-${id}`} rows={2} maxLength={500} value={v.description} onChange={(e) => set("description", e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor={`t-${id}`}>Type</Label>
          <Select id={`t-${id}`} value={v.type} onChange={(e) => set("type", e.target.value as PkgType)}>
            {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor={`p-${id}`}>Prix (€)</Label>
          <Input id={`p-${id}`} required inputMode="decimal" value={v.priceEuros} onChange={(e) => set("priceEuros", e.target.value)} placeholder="19.99" className="font-mono" />
        </div>
        {v.type === "WALLET_TOPUP" && (
          <div>
            <Label htmlFor={`w-${id}`}>Crédit wallet (€, défaut = prix)</Label>
            <Input id={`w-${id}`} inputMode="decimal" value={v.walletCreditEuros} onChange={(e) => set("walletCreditEuros", e.target.value)} className="font-mono" />
          </div>
        )}
        {v.type === "SUBSCRIPTION" && (
          <div className="grid grid-cols-[4rem_1fr] gap-2">
            <div>
              <Label htmlFor={`bc-${id}`}>Tous les</Label>
              <Input id={`bc-${id}`} type="number" min={1} max={36} value={v.billingIntervalCount} onChange={(e) => set("billingIntervalCount", e.target.value)} className="font-mono" />
            </div>
            <div>
              <Label htmlFor={`bi-${id}`}>Période</Label>
              <Select id={`bi-${id}`} value={v.billingInterval} onChange={(e) => set("billingInterval", e.target.value as Interval)}>
                {Object.entries(INTERVALS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </Select>
            </div>
          </div>
        )}
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-accent">Serveurs cibles <span className="font-normal text-muted-foreground">(aucun coché = tous)</span></legend>
        <div className="flex flex-wrap gap-3">
          {servers.length === 0 && <span className="text-xs text-muted-foreground">Créez d'abord un serveur.</span>}
          {servers.map((s) => (
            <label key={s.id} className="flex items-center gap-1.5 text-sm">
              <Checkbox
               
                checked={v.serverIds.includes(s.id)}
                onChange={(e) => set("serverIds", e.target.checked ? [...v.serverIds, s.id] : v.serverIds.filter((x) => x !== s.id))}
              />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={v.active} onChange={(e) => set("active", e.target.checked)} />
        Visible dans la boutique
      </label>
      <ErrorLine error={error} />
      <Button type="submit" disabled={busy} variant={editing ? "default" : "secondary"}>
        {editing ? <Save /> : <Plus />}
        {busy ? "Enregistrement…" : editing ? "Enregistrer" : "Créer le pack"}
      </Button>
    </form>
  );
}
