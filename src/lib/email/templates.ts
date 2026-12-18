/** Rédaction automatique des e-mails : l'administrateur ne règle que l'expéditeur et un pied de page. */

export const EMAIL_EVENTS = ["order.paid", "order.delivered", "order.refunded", "subscription.expired"] as const;
export type EmailEvent = (typeof EMAIL_EVENTS)[number];

export const EMAIL_EVENT_LABEL: Record<EmailEvent, string> = {
  "order.paid": "Confirmation de commande",
  "order.delivered": "Livraison effectuée",
  "order.refunded": "Remboursement",
  "subscription.expired": "Abonnement expiré",
};

export interface EmailContext {
  store: { name: string; slug: string; accentColor: string; emailFooter: string };
  appUrl: string;
  order?: {
    id: string;
    items: { name: string; quantity: number; unitPriceCents: number }[];
    totalCents: number;
    currency: string;
    buyer: string;
    /** Pseudo du bénéficiaire quand la commande est un cadeau. */
    giftFor?: string;
  };
  /** Nom du pack pour un abonnement qui expire. */
  packageName?: string;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const money = (cents: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Retire retours à la ligne et caractères de contrôle : un en-tête ne doit jamais pouvoir être détourné. */
const oneLine = (s: string) => s.replace(/[\r\n\u0000-\u001f]+/g, " ").trim();

interface Copy {
  subject: string;
  title: string;
  paragraphs: string[];
  cta?: { label: string; href: string };
}

function copy(event: EmailEvent, c: EmailContext): Copy {
  const o = c.order;
  const track = o ? { label: "Suivre ma commande", href: `${c.appUrl}/order/${o.id}` } : undefined;
  const shop = { label: "Retourner à la boutique", href: `${c.appUrl}/?store=${encodeURIComponent(c.store.slug)}` };
  const who = o?.giftFor ? `pour ${o.giftFor}` : "";
  switch (event) {
    case "order.paid":
      return {
        subject: `Commande confirmée · ${c.store.name}`,
        title: "Merci pour votre commande",
        paragraphs: [
          `Bonjour ${o?.buyer ?? ""}, votre paiement a bien été reçu${who ? ` (commande ${who})` : ""}.`,
          "La livraison en jeu démarre automatiquement. Vous recevrez un nouvel e-mail quand elle sera terminée.",
        ],
        cta: track,
      };
    case "order.delivered":
      return {
        subject: `Commande livrée · ${c.store.name}`,
        title: "Votre commande est livrée",
        paragraphs: [`Bonjour ${o?.buyer ?? ""}, votre commande ${who} a été livrée en jeu. Bon jeu !`],
        cta: track,
      };
    case "order.refunded":
      return {
        subject: `Commande remboursée · ${c.store.name}`,
        title: "Votre commande a été remboursée",
        paragraphs: [`Bonjour ${o?.buyer ?? ""}, votre commande a été remboursée. Selon votre moyen de paiement, le montant peut mettre quelques jours à apparaître.`],
        cta: track,
      };
    case "subscription.expired":
      return {
        subject: `Abonnement expiré · ${c.store.name}`,
        title: "Votre abonnement a expiré",
        paragraphs: [
          `Bonjour ${o?.buyer ?? ""}, votre abonnement${c.packageName ? ` « ${c.packageName} »` : ""} est arrivé à échéance et ses avantages ont été retirés.`,
          "Vous pouvez le reprendre à tout moment depuis la boutique.",
        ],
        cta: shop,
      };
  }
}

export function renderEmail(event: EmailEvent, c: EmailContext): RenderedEmail {
  const k = copy(event, c);
  const o = c.order;
  const accent = /^#[0-9a-fA-F]{6}$/.test(c.store.accentColor) ? c.store.accentColor : "#ff1e8a";
  const lines = o?.items.map((i) => `${i.quantity} × ${i.name}`) ?? [];

  const text = [
    k.title,
    "",
    ...k.paragraphs,
    ...(o ? ["", ...lines, `Total : ${money(o.totalCents, o.currency)}`, `Commande : ${o.id}`] : []),
    ...(k.cta ? ["", `${k.cta.label} : ${k.cta.href}`] : []),
    "",
    "--",
    c.store.name,
    ...(c.store.emailFooter ? [c.store.emailFooter] : []),
  ].join("\n");

  const rows = o
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-top:1px solid #e6e3dc">${o.items
        .map(
          (i) =>
            `<tr><td style="padding:10px 0;border-bottom:1px solid #e6e3dc">${i.quantity} × ${escapeHtml(i.name)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e6e3dc;font-family:monospace">${money(i.unitPriceCents * i.quantity, o.currency)}</td></tr>`,
        )
        .join("")}<tr><td style="padding:12px 0;font-weight:bold">Total</td><td align="right" style="padding:12px 0;font-weight:bold;font-family:monospace">${money(o.totalCents, o.currency)}</td></tr></table><p style="margin:0;color:#71717a;font-size:12px">Commande <span style="font-family:monospace">${escapeHtml(o.id)}</span></p>`
    : "";
  const button = k.cta
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(k.cta.href)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${escapeHtml(k.cta.label)}</a></p>`
    : "";
  const footer = c.store.emailFooter ? `<p style="margin:6px 0 0">${escapeHtml(c.store.emailFooter).replace(/\n/g, "<br>")}</p>` : "";

  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#faf9f6;font-family:Arial,Helvetica,sans-serif;color:#141416"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e6e3dc;border-radius:16px"><tr><td style="padding:20px 28px;border-bottom:3px solid ${accent};font-size:18px;font-weight:bold">${escapeHtml(c.store.name)}</td></tr><tr><td style="padding:28px;font-size:15px;line-height:1.6"><h1 style="margin:0 0 14px;font-size:22px">${escapeHtml(k.title)}</h1>${k.paragraphs.map((p) => `<p style="margin:0 0 12px">${escapeHtml(p)}</p>`).join("")}${rows}${button}</td></tr><tr><td style="padding:18px 28px;border-top:1px solid #e6e3dc;color:#71717a;font-size:12px">Message automatique de ${escapeHtml(c.store.name)}.${footer}</td></tr></table></td></tr></table></body></html>`;

  return { subject: oneLine(k.subject), text, html };
}

/** Exemple de contexte pour l'aperçu de l'administration. */
export function sampleContext(store: EmailContext["store"], appUrl: string): EmailContext {
  return {
    store,
    appUrl,
    packageName: "VIP Mensuel",
    order: {
      id: "cmexemple000000000000",
      items: [{ name: "VIP Mensuel", quantity: 1, unitPriceCents: 999 }],
      totalCents: 999,
      currency: "EUR",
      buyer: "Joueur",
    },
  };
}
