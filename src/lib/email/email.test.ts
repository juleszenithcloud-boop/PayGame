import { describe, expect, it, vi } from "vitest";

vi.mock("../env", () => ({ env: () => ({ API_KEY_PEPPER: "pepper-de-test-0123456789-0123456789-ab" }) }));

const { decryptSecret, encryptSecret } = await import("./crypto");
const { renderEmail, sampleContext } = await import("./templates");
const { emailSettingsSchema } = await import("./settings");

const store = { name: "Ma Boutique", slug: "ma-boutique", accentColor: "#1d4ed8", emailFooter: "Support : aide@exemple.fr" };

describe("chiffrement du mot de passe SMTP", () => {
  it("aller-retour, sans le mot de passe en clair", () => {
    const enc = encryptSecret("mot-de-passe-smtp");
    expect(enc).not.toContain("mot-de-passe-smtp");
    expect(decryptSecret(enc)).toBe("mot-de-passe-smtp");
  });
  it("deux chiffrements du même texte diffèrent (IV aléatoire)", () => {
    expect(encryptSecret("x")).not.toBe(encryptSecret("x"));
  });
  it("une valeur altérée ou vide est refusée", () => {
    const [iv, tag, data] = encryptSecret("secret").split(".");
    expect(decryptSecret(`${iv}.${tag}.${data!.slice(0, -2)}AA`)).toBeNull();
    expect(decryptSecret("")).toBeNull();
    expect(decryptSecret("n'importe quoi")).toBeNull();
  });
});

describe("rédaction des e-mails", () => {
  const ctx = sampleContext(store, "https://shop.example");

  it.each(["order.paid", "order.delivered", "order.refunded", "subscription.expired"] as const)("%s : objet, texte et HTML", (event) => {
    const m = renderEmail(event, ctx);
    expect(m.subject).toContain("Ma Boutique");
    expect(m.text).toContain("Support : aide@exemple.fr");
    expect(m.html).toContain("#1d4ed8");
    expect(m.html).toContain("Message automatique de Ma Boutique");
  });

  it("le lien de suivi pointe vers la commande", () => {
    expect(renderEmail("order.paid", ctx).html).toContain("https://shop.example/order/cmexemple000000000000");
  });

  it("échappe le HTML venant des joueurs et de la boutique", () => {
    const evil = { ...ctx, store: { ...store, name: "<img src=x onerror=alert(1)>", emailFooter: "<script>x</script>" }, order: { ...ctx.order!, buyer: "<b>Pirate</b>", items: [{ name: "<i>VIP</i>", quantity: 1, unitPriceCents: 100 }] } };
    const html = renderEmail("order.paid", evil).html;
    for (const raw of ["<img src=x", "<script>", "<b>Pirate", "<i>VIP"]) expect(html).not.toContain(raw);
    expect(html).toContain("&lt;b&gt;Pirate");
  });

  it("l'objet ne peut pas contenir de saut de ligne (injection d'en-tête)", () => {
    const m = renderEmail("order.paid", { ...ctx, store: { ...store, name: "Boutique\r\nBcc: pirate@exemple.fr" } });
    expect(m.subject).not.toMatch(/[\r\n]/);
  });

  it("indique le bénéficiaire d'un cadeau", () => {
    expect(renderEmail("order.paid", { ...ctx, order: { ...ctx.order!, giftFor: "Ami" } }).text).toContain("pour Ami");
  });

  it("une couleur invalide retombe sur la couleur par défaut", () => {
    expect(renderEmail("order.paid", { ...ctx, store: { ...store, accentColor: "red;}</style>" } }).html).toContain("#ff1e8a");
  });
});

describe("réglages SMTP", () => {
  const ok = { emailEnabled: true, smtpHost: "smtp.exemple.fr", smtpPort: 587, smtpSecure: false, smtpUser: "u", emailFromName: "Boutique", emailFrom: "Boutique@Exemple.fr", emailReplyTo: "", emailFooter: "", emailEvents: ["order.paid"] };
  it("normalise l'adresse d'expédition", () => expect(emailSettingsSchema.parse(ok).emailFrom).toBe("boutique@exemple.fr"));
  it.each([
    ["serveur avec une URL", { smtpHost: "http://x/y" }],
    ["port hors plage", { smtpPort: 70000 }],
    ["nom d'expéditeur sur deux lignes", { emailFromName: "A\nBcc: x@y.fr" }],
    ["événement inconnu", { emailEvents: ["order.hacked"] }],
    ["adresse invalide", { emailFrom: "pas-une-adresse" }],
  ])("refuse : %s", (_label, over) => expect(emailSettingsSchema.safeParse({ ...ok, ...over }).success).toBe(false));
});
