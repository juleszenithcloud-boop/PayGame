"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/ui/kit";
import { useApi } from "./use-api";

export function AccountForm({ email: initial }: { email: string }) {
  const { call, busy, error } = useApi();
  const [email, setEmail] = useState(initial);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (await call("account", "PATCH", { email, current, password })) {
      setCurrent("");
      setPassword("");
      setSaved(true);
    }
  }

  return (
    <Panel className="max-w-md">
      <form onSubmit={submit} className="space-y-4 p-4">
        <Field label="E-mail de connexion">
          <Input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Nouveau mot de passe" hint="Vide : inchangé.">
          <Input type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Mot de passe actuel" hint="Oublié ? Saisissez le secret d'administration (ADMIN_SECRET).">
          <Input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        {error && <Notice>{error}</Notice>}
        {saved && <p role="status" className="text-sm text-ok">Enregistré</p>}
        <Button type="submit" variant="solid" disabled={busy}>Enregistrer</Button>
      </form>
    </Panel>
  );
}
