import { EmailSettings } from "@/components/admin/email-form";
import { ActionButton } from "@/components/admin/actions";
import { StoreSetup } from "@/components/admin/forms";
import { Empty, Notice, PageTitle, Panel, Status, Table, Td, Th } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { EMAIL_EVENTS, EMAIL_EVENT_LABEL, renderEmail, sampleContext, type EmailEvent } from "@/lib/email/templates";

const fmt = (d: Date | null) => (d ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

export default async function AdminEmailsPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;
  const [messages, failed] = await Promise.all([
    db.emailMessage.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.emailMessage.count({ where: { storeId: store.id, status: "FAILED" } }),
  ]);
  const ctx = sampleContext(store, env().APP_URL);
  return (
    <>
      <PageTitle title="E-mails" sub="Les messages sont rédigés automatiquement. Vous ne réglez que l'envoi." />
      {failed > 0 && <Notice tone="amber">{failed} e-mail(s) en échec : vérifiez vos réglages SMTP puis relancez-les dans le journal.</Notice>}
      <EmailSettings
        hasPassword={!!store.smtpPasswordEnc}
        initial={{
          emailEnabled: store.emailEnabled, smtpHost: store.smtpHost, smtpPort: store.smtpPort, smtpSecure: store.smtpSecure,
          smtpUser: store.smtpUser, emailFromName: store.emailFromName, emailFrom: store.emailFrom, emailReplyTo: store.emailReplyTo,
          emailFooter: store.emailFooter, emailEvents: store.emailEvents,
        }}
      />

      <h2 className="mb-3 mt-10 font-heading text-lg font-bold">Aperçu des messages</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {EMAIL_EVENTS.map((ev: EmailEvent) => {
          const mail = renderEmail(ev, ctx);
          return (
            <Panel key={ev} title={EMAIL_EVENT_LABEL[ev]}>
              <p className="border-b border-line px-4 py-2 text-xs text-dim">Objet : {mail.subject}</p>
              <iframe title={EMAIL_EVENT_LABEL[ev]} sandbox="" srcDoc={mail.html} className="h-[420px] w-full rounded-b-lg bg-bg" />
            </Panel>
          );
        })}
      </div>

      <h2 className="mb-3 mt-10 font-heading text-lg font-bold">Journal</h2>
      {messages.length === 0 ? (
        <Empty title="Aucun e-mail pour l'instant">Les messages apparaissent ici dès qu'un client laisse son adresse en commandant.</Empty>
      ) : (
        <Table>
          <thead><tr><Th>Date</Th><Th>Type</Th><Th>Destinataire</Th><Th>Statut</Th><Th>Détail</Th><Th /></tr></thead>
          <tbody>
            {messages.map((m) => (
              <tr key={m.id}>
                <Td>{fmt(m.createdAt)}</Td>
                <Td>{EMAIL_EVENT_LABEL[m.event as EmailEvent] ?? m.event}</Td>
                <Td className="font-mono text-xs">{m.toEmail}</Td>
                <Td><Status value={m.status} /></Td>
                <Td className="max-w-[260px] truncate text-xs text-dim" title={m.lastError ?? undefined}>{m.lastError ?? (m.status === "PENDING" && m.attempts ? `Nouvel essai ${fmt(m.nextAttemptAt)}` : "")}</Td>
                <Td>{m.status === "FAILED" && <ActionButton path={`email/${m.id}/retry`} method="POST">Relancer</ActionButton>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
