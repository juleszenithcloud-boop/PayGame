"use client";

import { useState } from "react";
import { Button, Check, Field, Input, Notice, Panel, Textarea } from "@/components/ui/kit";
import { EMAIL_EVENTS, EMAIL_EVENT_LABEL, type EmailEvent } from "@/lib/email/templates";
import { useApi } from "./use-api";

export interface EmailForm {
  emailEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  emailFromName: string;
  emailFrom: string;
  emailReplyTo: string;
  emailFooter: string;
  emailEvents: string[];
}

export function EmailSettings({ initial, hasPassword }: { initial: EmailForm; hasPassword: boolean }) {
  const { call, busy, error } = useApi();
  const test = useApi();
  const [v, setV] = useState(initial);
  const [password, setPassword] = useState("");
  const [clear, setClear] = useState(false);
  const [to, setTo] = useState("");
  const [saved, setSaved] = useState(false);
  const [sent, setSent] = useState(false);
  const text = (k: keyof EmailForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const toggleEvent = (ev: string) => setV({ ...v, emailEvents: v.emailEvents.includes(ev) ? v.emailEvents.filter((x) => x !== ev) : [...v.emailEvents, ev] });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (await call("email", "PATCH", { ...v, smtpPassword: password, clearPassword: clear })) {
      setPassword("");
      setClear(false);
      setSaved(true);
    }
  }

  async function sendTest() {
    setSent(false);
    if (await test.call("email/test", "POST", { to }, false)) setSent(true);
  }

  return (
    <div className="space-y-6">
      <Panel title="Serveur d'envoi (SMTP)">
        <form onSubmit={save} className="space-y-4 p-4">
          <Check label="Envoyer des e-mails à mes clients" checked={v.emailEnabled} onChange={(e) => setV({ ...v, emailEnabled: e.target.checked })} />
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Serveur SMTP"><Input value={v.smtpHost} onChange={text("smtpHost")} placeholder="smtp.exemple.fr" autoComplete="off" /></Field>
            <Field label="Port"><Input type="number" min={1} max={65535} value={v.smtpPort} onChange={(e) => setV({ ...v, smtpPort: Number(e.target.value) })} /></Field>
          </div>
          <Check label="Connexion chiffrée dès l'ouverture (SSL/TLS, port 465)" checked={v.smtpSecure} onChange={(e) => setV({ ...v, smtpSecure: e.target.checked })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Identifiant"><Input value={v.smtpUser} onChange={text("smtpUser")} autoComplete="off" /></Field>
            <Field label="Mot de passe" hint={hasPassword && !clear ? "Enregistré. Laissez vide pour le conserver." : undefined}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </Field>
          </div>
          {hasPassword && <Check label="Supprimer le mot de passe enregistré" checked={clear} onChange={(e) => setClear(e.target.checked)} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom de l'expéditeur"><Input value={v.emailFromName} onChange={text("emailFromName")} placeholder="Ma boutique" /></Field>
            <Field label="Adresse d'expédition"><Input type="email" value={v.emailFrom} onChange={text("emailFrom")} placeholder="boutique@exemple.fr" /></Field>
          </div>
          <Field label="Adresse de réponse" hint="Facultatif."><Input type="email" value={v.emailReplyTo} onChange={text("emailReplyTo")} /></Field>
          <Field label="Pied de page" hint="Ajouté sous chaque e-mail (mentions, lien de support…).">
            <Textarea rows={2} maxLength={500} value={v.emailFooter} onChange={text("emailFooter")} />
          </Field>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">E-mails envoyés automatiquement</legend>
            {EMAIL_EVENTS.map((ev: EmailEvent) => (
              <Check key={ev} label={EMAIL_EVENT_LABEL[ev]} checked={v.emailEvents.includes(ev)} onChange={() => toggleEvent(ev)} />
            ))}
          </fieldset>
          {error && <Notice>{error}</Notice>}
          {saved && <p role="status" className="text-sm text-ok">Enregistré</p>}
          <Button type="submit" variant="solid" disabled={busy}>Enregistrer</Button>
        </form>
      </Panel>

      <Panel title="Envoyer un e-mail de test">
        <div className="space-y-3 p-4">
          <p className="text-sm text-dim">Utilise les réglages enregistrés : enregistrez avant de tester.</p>
          <div className="flex flex-wrap gap-2">
            <Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="vous@exemple.fr" className="max-w-xs" />
            <Button disabled={test.busy || !to} onClick={sendTest}>Envoyer le test</Button>
          </div>
          {test.error && <Notice>{test.error}</Notice>}
          {sent && <p role="status" className="text-sm text-ok">Message envoyé</p>}
        </div>
      </Panel>
    </div>
  );
}
