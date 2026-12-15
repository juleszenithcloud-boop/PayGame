"use client";

import { useState } from "react";
import { btnAmber, btnPrimary, input, label } from "./ui";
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
          <label htmlFor={`n-${id}`} className={label}>Nom</label>
          <input id={`n-${id}`} required maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor={`c-${id}`} className={label}>Catégorie</label>
          <select id={`c-${id}`} value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={input}>
            <option value="">— Aucune —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`d-${id}`} className={label}>Description</label>
        <textarea id={`d-${id}`} rows={2} maxLength={500} value={v.description} onChange={(e) => set("description", e.target.value)} className={input} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`t-${id}`} className={label}>Type</label>
          <select id={`t-${id}`} value={v.type} onChange={(e) => set("type", e.target.value as PkgType)} className={input}>
            {Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`p-${id}`} className={label}>Prix (€)</label>
          <input id={`p-${id}`} required inputMode="decimal" value={v.priceEuros} onChange={(e) => set("priceEuros", e.target.value)} placeholder="19.99" className={`${input} font-mono`} />
        </div>
        {v.type === "WALLET_TOPUP" && (
          <div>
            <label htmlFor={`w-${id}`} className={label}>Crédit wallet (€, défaut = prix)</label>
            <input id={`w-${id}`} inputMode="decimal" value={v.walletCreditEuros} onChange={(e) => set("walletCreditEuros", e.target.value)} className={`${input} font-mono`} />
          </div>
        )}
        {v.type === "SUBSCRIPTION" && (
          <div className="grid grid-cols-[4rem_1fr] gap-2">
            <div>
              <label htmlFor={`bc-${id}`} className={label}>Tous les</label>
              <input id={`bc-${id}`} type="number" min={1} max={36} value={v.billingIntervalCount} onChange={(e) => set("billingIntervalCount", e.target.value)} className={`${input} font-mono`} />
            </div>
            <div>
              <label htmlFor={`bi-${id}`} className={label}>Période</label>
              <select id={`bi-${id}`} value={v.billingInterval} onChange={(e) => set("billingInterval", e.target.value as Interval)} className={input}>
                {Object.entries(INTERVALS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </select>
            </div>
          </div>
        )}
      </div>
      <fieldset>
        <legend className={label}>Serveurs cibles <span className="font-normal text-muted-foreground">(aucun coché = tous)</span></legend>
        <div className="flex flex-wrap gap-3">
          {servers.length === 0 && <span className="text-xs text-muted-foreground">Créez d'abord un serveur.</span>}
          {servers.map((s) => (
            <label key={s.id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={v.serverIds.includes(s.id)}
                onChange={(e) => set("serverIds", e.target.checked ? [...v.serverIds, s.id] : v.serverIds.filter((x) => x !== s.id))}
              />
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
        Visible dans la boutique
      </label>
      <ErrorLine error={error} />
      <button type="submit" disabled={busy} className={editing ? btnPrimary : btnAmber}>
        {busy ? "Enregistrement…" : editing ? "Enregistrer" : "Créer le pack"}
      </button>
    </form>
  );
}
