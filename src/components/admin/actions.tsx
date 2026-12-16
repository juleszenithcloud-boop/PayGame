"use client";

import { useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui/kit";
import { useApi } from "./use-api";

/** Bouton qui déclenche un appel admin, avec confirmation facultative. */
export function ActionButton({ path, method, body, confirm: question, variant, children }: {
  path: string;
  method: string;
  body?: unknown;
  confirm?: string;
  variant?: "solid" | "quiet" | "danger";
  children: React.ReactNode;
}) {
  const { call, busy, error } = useApi();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button size="sm" variant={variant} disabled={busy} onClick={() => (!question || window.confirm(question)) && call(path, method, body)}>
        {children}
      </Button>
      {error && <span className="text-xs text-bad">{error}</span>}
    </span>
  );
}

export function CryptoConfirm({ orderId }: { orderId: string }) {
  const { call, busy, error } = useApi();
  const [txHash, setTxHash] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (window.confirm("Avez-vous vérifié le montant reçu sur la blockchain ?")) await call(`orders/${orderId}/confirm`, "POST", { txHash });
  }

  return (
    <form className="space-y-2" onSubmit={submit}>
      <Field label="Hash de la transaction">
        <Input required minLength={8} value={txHash} onChange={(e) => setTxHash(e.target.value)} className="font-mono" />
      </Field>
      <Button type="submit" variant="solid" disabled={busy}>
        Confirmer le paiement
      </Button>
      {error && <Notice>{error}</Notice>}
    </form>
  );
}

export function LoginForm() {
  const { call, busy, error, router } = useApi();
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await call("login", "POST", email ? { email, password: secret } : { secret }, false)) {
      router.replace("/admin");
      router.refresh();
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label="E-mail">
        <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Mot de passe" hint="Oublié ? Laissez l'e-mail vide, saisissez ADMIN_SECRET, puis changez-le dans Compte.">
        <Input type="password" autoComplete="current-password" required value={secret} onChange={(e) => setSecret(e.target.value)} className="font-mono" />
      </Field>
      {error && <Notice>{error}</Notice>}
      <Button type="submit" variant="solid" className="w-full" disabled={busy}>
        {busy ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}
