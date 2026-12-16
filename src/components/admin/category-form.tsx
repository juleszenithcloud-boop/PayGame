"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorLine, useAdminApi } from "./use-api";

export function CategoryForm() {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call("categories", "POST", { name })) setName("");
      }}
    >
      <Input aria-label="Nouvelle catégorie" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle catégorie (ex. Véhicules)" className="min-w-48 flex-1" />
      <Button type="submit" variant="outline" disabled={busy}><Plus /> Ajouter</Button>
      <div className="w-full"><ErrorLine error={error} /></div>
    </form>
  );
}
