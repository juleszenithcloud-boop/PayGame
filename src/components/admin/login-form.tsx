"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

export function LoginForm() {
  const { call, busy, error, router } = useAdminApi();
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);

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
        <Label htmlFor="secret">Secret d'administration</Label>
        <div className="relative">
          <Input id="secret" type={visible ? "text" : "password"} autoComplete="current-password" required value={secret} onChange={(e) => setSecret(e.target.value)} className="pr-11 font-mono" />
          <Button variant="ghost" size="icon" aria-label={visible ? "Masquer le secret" : "Afficher le secret"} className="absolute right-0.5 top-0.5" onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        </div>
      </div>
      <ErrorLine error={error} />
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? <Loader2 className="animate-spin" /> : <LogIn />} {busy ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}
