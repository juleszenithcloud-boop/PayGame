"use client";

import { useState } from "react";
import { btnPrimary, card, input, label } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

export function StoreSetup() {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  return (
    <form
      className={`${card} max-w-md space-y-4`}
      onSubmit={async (e) => {
        e.preventDefault();
        await call("store", "POST", { name, slug });
      }}
    >
      <h2 className="font-heading text-xl font-bold text-accent">Créer votre boutique</h2>
      <div>
        <label htmlFor="sname" className={label}>Nom</label>
        <input id="sname" required value={name} onChange={(e) => setName(e.target.value)} className={input} />
      </div>
      <div>
        <label htmlFor="sslug" className={label}>Slug (URL : /?store=slug)</label>
        <input id="sslug" required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="ma-boutique" className={`${input} font-mono`} />
      </div>
      <ErrorLine error={error} />
      <button type="submit" disabled={busy} className={btnPrimary}>Créer</button>
    </form>
  );
}
