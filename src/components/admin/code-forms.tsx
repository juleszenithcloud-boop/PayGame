"use client";

import { useState } from "react";
import { btnPrimary, input, label } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

export function CouponForm() {
  const { call, busy, error } = useAdminApi();
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  const [value, setValue] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const n = Number(value.replace(",", "."));
        const ok = await call("coupons", "POST", {
          code,
          ...(kind === "percent" ? { percentOff: n } : { amountOffEuros: n }),
          maxUses: maxUses ? Number(maxUses) : null,
          expiresAt: expiresAt || null,
        });
        if (ok) { setCode(""); setValue(""); setMaxUses(""); setExpiresAt(""); }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cp-code" className={label}>Code (majuscules automatiques)</label>
          <input id="cp-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className={`${input} font-mono uppercase`} />
        </div>
        <div className="grid grid-cols-[8rem_1fr] gap-2">
          <div>
            <label htmlFor="cp-kind" className={label}>Remise</label>
            <select id="cp-kind" value={kind} onChange={(e) => setKind(e.target.value as "percent" | "amount")} className={input}>
              <option value="percent">en %</option>
              <option value="amount">en €</option>
            </select>
          </div>
          <div>
            <label htmlFor="cp-val" className={label}>Valeur</label>
            <input id="cp-val" required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={`${input} font-mono`} />
          </div>
        </div>
        <div>
          <label htmlFor="cp-max" className={label}>Utilisations max (optionnel)</label>
          <input id="cp-max" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className={`${input} font-mono`} />
        </div>
        <div>
          <label htmlFor="cp-exp" className={label}>Expire le (optionnel)</label>
          <input id="cp-exp" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={input} />
        </div>
      </div>
      <ErrorLine error={error} />
      <button type="submit" disabled={busy} className={btnPrimary}>Créer le code promo</button>
    </form>
  );
}

export function CreatorCodeForm() {
  const { call, busy, error } = useAdminApi();
  const [code, setCode] = useState("");
  const [commission, setCommission] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call("creator-codes", "POST", { code, commissionPercent: Number(commission.replace(",", ".")) })) {
          setCode("");
          setCommission("");
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cr-code" className={label}>Code créateur</label>
          <input id="cr-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MONSTREAMER" className={`${input} font-mono uppercase`} />
        </div>
        <div>
          <label htmlFor="cr-com" className={label}>Commission (%)</label>
          <input id="cr-com" required inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="10" className={`${input} font-mono`} />
        </div>
      </div>
      <ErrorLine error={error} />
      <button type="submit" disabled={busy} className={btnPrimary}>Créer le code créateur</button>
    </form>
  );
}
