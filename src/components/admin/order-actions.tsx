"use client";

import { btnDanger, btnGhost, input } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";
import { useState } from "react";

export function WalletRefundButton({ orderId }: { orderId: string }) {
  const { call, busy, error } = useAdminApi();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy}
        className={btnDanger}
        onClick={() => confirm("Rembourser cette commande sur le solde du joueur ?") && call(`orders/${orderId}/refund`, "POST")}
      >
        Rembourser au wallet
      </button>
      <ErrorLine error={error} />
    </div>
  );
}

export function CryptoConfirmForm({ orderId }: { orderId: string }) {
  const { call, busy, error } = useAdminApi();
  const [txHash, setTxHash] = useState("");
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (confirm("Avez-vous vérifié le montant reçu sur la blockchain ?")) await call(`orders/${orderId}/confirm`, "POST", { txHash });
      }}
    >
      <input aria-label="Hash de transaction" required minLength={8} value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="hash de transaction" className={`${input} max-w-sm font-mono`} />
      <button type="submit" disabled={busy} className={btnGhost}>Confirmer le paiement</button>
      <ErrorLine error={error} />
    </form>
  );
}
