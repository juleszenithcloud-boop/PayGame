"use client";

import { useState } from "react";
import { CheckCircle2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

export function WalletRefundButton({ orderId }: { orderId: string }) {
  const { call, busy, error } = useAdminApi();
  return (
    <div className="space-y-2">
      <Button variant="destructive" disabled={busy} onClick={() => confirm("Rembourser cette commande sur le solde du joueur ?") && call(`orders/${orderId}/refund`, "POST")}>
        <Undo2 /> Rembourser au wallet
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}

export function CryptoConfirmForm({ orderId }: { orderId: string }) {
  const { call, busy, error } = useAdminApi();
  const [txHash, setTxHash] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (confirm("Avez-vous vérifié le montant reçu sur la blockchain ?")) await call(`orders/${orderId}/confirm`, "POST", { txHash });
      }}
    >
      <Input aria-label="Hash de transaction" required minLength={8} value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="Hash de transaction (0x…)" className="font-mono" />
      <Button type="submit" variant="outline" disabled={busy}>
        <CheckCircle2 /> Confirmer le paiement
      </Button>
      <ErrorLine error={error} />
    </form>
  );
}
