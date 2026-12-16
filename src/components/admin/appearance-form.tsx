"use client";

import { useState } from "react";
import { Button, Field, Input, Notice, Panel, Textarea } from "@/components/ui/kit";
import type { Appearance } from "@/lib/appearance";
import { useApi } from "./use-api";

export function AppearanceForm({ slug, initial }: { slug: string; initial: Appearance }) {
  const { call, busy, error } = useApi();
  const [v, setV] = useState(initial);
  const [version, setVersion] = useState(0);
  const set = (k: keyof Appearance) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await call("appearance", "PATCH", v)) setVersion((n) => n + 1);
  }

  return (
    <>
      <Panel>
        <form onSubmit={submit} className="space-y-4 p-4">
          <Field label="Couleur principale"><Input type="color" value={v.accentColor} onChange={set("accentColor")} className="w-24 p-1" /></Field>
          <Field label="Logo (adresse de l'image)"><Input type="url" value={v.logoUrl} onChange={set("logoUrl")} placeholder="https://…" /></Field>
          <Field label="Bannière (adresse de l'image)"><Input type="url" value={v.bannerUrl} onChange={set("bannerUrl")} placeholder="https://…" /></Field>
          <Field label="Titre d'accueil" hint="Vide : titre par défaut."><Input maxLength={120} value={v.headline} onChange={set("headline")} /></Field>
          <Field label="Texte d'accueil"><Textarea rows={2} maxLength={300} value={v.tagline} onChange={set("tagline")} /></Field>
          <Field label="CSS personnalisé" hint="Repères : .pg-shop .pg-header .pg-hero .pg-packs .pg-pack">
            <Textarea rows={8} spellCheck={false} value={v.customCss} onChange={set("customCss")} className="font-mono text-xs" placeholder=".pg-pack { border-radius: 0; }" />
          </Field>
          {error && <Notice>{error}</Notice>}
          <Button type="submit" variant="solid" disabled={busy}>Enregistrer</Button>
        </form>
      </Panel>
      <Panel title="Aperçu (après enregistrement)">
        <iframe key={version} title="Aperçu de la boutique" src={`/?store=${slug}`} className="h-[600px] w-full" />
      </Panel>
    </>
  );
}
