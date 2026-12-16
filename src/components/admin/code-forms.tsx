"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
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
          <Label htmlFor="cp-code">Code (majuscules automatiques)</Label>
          <Input id="cp-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className="font-mono uppercase" />
        </div>
        <div className="grid grid-cols-[8rem_1fr] gap-2">
          <div>
            <Label htmlFor="cp-kind">Remise</Label>
            <Select id="cp-kind" value={kind} onChange={(e) => setKind(e.target.value as "percent" | "amount")}>
              <option value="percent">en %</option>
              <option value="amount">en €</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="cp-val">Valeur</Label>
            <Input id="cp-val" required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="font-mono" />
          </div>
        </div>
        <div>
          <Label htmlFor="cp-max">Utilisations max (optionnel)</Label>
          <Input id="cp-max" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="font-mono" />
        </div>
        <div>
          <Label htmlFor="cp-exp">Expire le (optionnel)</Label>
          <Input id="cp-exp" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </div>
      </div>
      <ErrorLine error={error} />
      <Button type="submit" disabled={busy}><Plus /> Créer le code promo</Button>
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
          <Label htmlFor="cr-code">Code créateur</Label>
          <Input id="cr-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MONSTREAMER" className="font-mono uppercase" />
        </div>
        <div>
          <Label htmlFor="cr-com">Commission (%)</Label>
          <Input id="cr-com" required inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="10" className="font-mono" />
        </div>
      </div>
      <ErrorLine error={error} />
      <Button type="submit" disabled={busy}><Plus /> Créer le code créateur</Button>
    </form>
  );
}
