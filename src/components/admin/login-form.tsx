"use client";

import { useState } from "react";
import { btnPrimary, input, label } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

export function LoginForm() {
  const { call, busy, error, router } = useAdminApi();
  const [secret, setSecret] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await call("login", "POST", { secret }, false)) {
      router.replace("/admin");
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="secret" className={label}>Secret d'administration</label>
        <input id="secret" type="password" autoComplete="current-password" required value={secret} onChange={(e) => setSecret(e.target.value)} className={`${input} font-mono`} />
      </div>
      <ErrorLine error={error} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
        {busy ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
