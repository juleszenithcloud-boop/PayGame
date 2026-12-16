"use client";

import { useState } from "react";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

export function StoreSetup() {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  return (
    <form
      className="mx-auto max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        await call("store", "POST", { name, slug });
      }}
    >
      <h2 className="font-heading text-xl font-bold text-accent">Créer votre boutique</h2>
      <div>
        <Label htmlFor="sname">Nom</Label>
        <Input id="sname" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="sslug">Slug (URL : /?store=slug)</Label>
        <Input id="sslug" required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="ma-boutique" className="font-mono" />
      </div>
      <ErrorLine error={error} />
      <Button type="submit" disabled={busy} className="w-full"><Store /> Créer la boutique</Button>
    </form>
  );
}
