"use client";

import { useState } from "react";
import { btnPrimary, input, label } from "./ui";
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
      <div className="min-w-48 flex-1">
        <label htmlFor="catname" className={label}>Nouvelle catégorie</label>
        <input id="catname" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={input} />
      </div>
      <button type="submit" disabled={busy} className={btnPrimary}>Ajouter</button>
      <div className="w-full"><ErrorLine error={error} /></div>
    </form>
  );
}
