# PayGame

Alternative **open source, auto-hébergeable et sans commission** à Tebex pour les serveurs de jeu (GMod, FiveM, Minecraft, Rust).
Boutique publique, paiements Stripe, file de livraison persistante et administration, dans **un seul projet Next.js**.

## Architecture

Monolithe unifié : un projet Next.js (App Router) + TypeScript strict, un `.env` à la racine, aucun dossier `frontend/` / `backend/`.

```
prisma/
  schema.prisma          # modèle de données PostgreSQL
  seed.ts                # données de test (idempotent)
src/
  app/
    page.tsx             # boutique publique (/)
    checkout/            # pages de retour Stripe (success / cancel)
    admin/               # interface d'administration (/admin)
    api/
      checkout/          # POST : crée la commande + session de paiement
      webhooks/stripe/   # POST : webhook signé, idempotent
      delivery/queue/    # GET  : un serveur de jeu récupère ses livraisons
      delivery/ack/      # POST : accusé de réception avec preuve d'exécution
      admin/             # API de gestion (protégée)
  components/            # shop/ (boutique) et admin/
  lib/
    webhooks.ts          # pipeline commun des webhooks
    db.ts                # singleton Prisma
    env.ts               # variables d'environnement validées (Zod)
    providers/           # PaymentProvider : Stripe, PayPal, Crypto
    engine/delivery.ts   # moteur de livraison (jobs, verrouillage, ACK, remboursements)
    server-auth.ts       # clés API des serveurs de jeu
    admin-auth.ts        # session admin signée
```

### Garanties de fiabilité

- **Validation stricte** de toutes les entrées avec Zod.
- **Idempotence** : `Idempotency-Key` sur le checkout ; chaque `event.id` de webhook n'est traité qu'une fois (marqueur + traitement dans une même transaction) ; chaque job de livraison a une `dedupeKey` unique.
- **Signatures HMAC** : les webhooks Stripe sont vérifiés sur le corps brut avant tout traitement.
- **Clés API serveurs** : seul le hash HMAC-SHA256 (avec `API_KEY_PEPPER`) est stocké ; la clé en clair n'est affichée qu'une fois.
- **Livraison robuste** : verrouillage atomique des jobs, reprise des jobs bloqués, tentatives limitées avec délai croissant, preuve d'exécution conservée.
- Les valeurs injectées dans les commandes serveur (`{username}`, `{steamid64}`, `{steamid}`…) sont **assainies**.

## Configuration (`.env`)

```sh
cp .env.example .env
```

| Variable | Rôle |
| --- | --- |
| `APP_URL` | URL publique (retours Stripe) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Identifiants PostgreSQL (utilisés par Docker) |
| `DATABASE_URL` | Connexion Prisma (en local : `localhost:5432`) |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Secret du webhook (`whsec_…`) |
| `API_KEY_PEPPER` | Poivre HMAC des clés serveurs (≥ 32 car.) |
| `ADMIN_SECRET` | Secret d'accès à `/admin` (≥ 16 car.) |
| `CRON_SECRET` | Secret de la route cron d'expiration (≥ 16 car. ; sans lui, la route répond 503) |
| `SUBSCRIPTION_GRACE_SECONDS` | Délai après la fin de période avant révocation (défaut 3 jours) |
| `DELIVERY_LOCK_SECONDS` | Délai avant qu'un job `IN_PROGRESS` sans ACK soit remis en file |
| `DELIVERY_MAX_ATTEMPTS` | Tentatives maximum par job |

> ⚠️ Les valeurs d'exemple sont à **remplacer** en production (`openssl rand -hex 32`). Ne committez jamais `.env`. Changer `API_KEY_PEPPER` invalide toutes les clés serveurs existantes.

## Lancement

### Avec Docker (PostgreSQL + application)

```sh
cp .env.example .env     # renseignez les clés Stripe et les secrets
docker compose up --build
```

L'application démarre sur http://localhost:3000 et synchronise le schéma (`prisma db push`) au démarrage.

### En local

Sous Windows ou macOS, lancez d'abord Docker Desktop si PostgreSQL tourne dans Docker.

```sh
npm install
docker compose up -d db      # PostgreSQL seul
npx prisma db push           # crée les tables
PAYGAME_DEMO=1 npm run db:seed   # données de démonstration, uniquement sur demande
npm run dev
```

Le seed crée une boutique `demo`, un serveur `Demo GMod`, deux packs (`VIP Permanent`, `VIP Mensuel`), le code promo `WELCOME10` et le code créateur `DEMOCREATOR`. Il affiche une **clé API de test fixe** (développement uniquement).

### Données de démonstration (admin)

```sh
npm run db:demo        # commandes à tous les statuts, soldes wallet, commissions (relançable)
npm run db:demo:clean  # supprime uniquement la démo
```

La démo est isolée (clés `demodata_`, codes `DEMO_*`, packs masqués et serveur « [Démo] » dont la clé n'est jamais affichée). Les données du seed restent intactes. Réservé à une base locale.

Vérifications : `npx tsc --noEmit`, `npx prisma validate`, `npx next build`.

### Tests

```sh
npm test          # Vitest en mode watch
npm run test:run  # exécution unique (CI)
```

Le panier (`cart.test.ts`) et le moteur de livraison (`delivery.test.ts`, y compris les routes `queue` / `ack`) sont couverts. Les tests du moteur tournent sur une base **en mémoire** (`src/test/fake-db.ts`), sans PostgreSQL ni Stripe.

#### Tests d'intégration PostgreSQL

Les fichiers `src/test/integration/*.integration.test.ts` exécutent les vraies requêtes Prisma (checkout idempotent, webhook Stripe signé et idempotent, création de jobs sans doublon, verrouillage atomique concurrent, ACK, statuts `DELIVERED` / `PARTIALLY_DELIVERED`).

```sh
docker compose up -d db
npx prisma db push
npm run test:integration
```

- **Sans base joignable**, ces suites sont **ignorées** avec un message explicite : `npm run test:run` n'échoue pas.
- La base utilisée est `TEST_DATABASE_URL`, sinon `DATABASE_URL` (variable d'environnement, puis `.env`). Préférez une base dédiée aux tests.
- Garde-fou : un hôte non local est refusé sauf `ALLOW_REMOTE_INTEGRATION=1`.
- Chaque suite travaille dans sa propre boutique (préfixe `it_…`) et la supprime à la fin : le script est relançable sans polluer la base.

## Administration (`/admin`)

Au premier lancement, créez votre compte et votre boutique depuis la page d'accueil (`/#creer-boutique`). L'inscription est refusée dès qu'une boutique existe ; en production elle demande `ADMIN_SECRET`.

Connectez-vous ensuite avec votre e-mail et votre mot de passe. Mot de passe oublié : laissez l'e-mail vide, saisissez `ADMIN_SECRET`, puis changez-le dans **Compte**.

La boutique publique est sur `/?store=<slug>`. Son apparence (couleur, logo, bannière, textes, CSS personnalisé) se règle dans **Apparence**.

Vous pouvez aussi vous connecter avec `ADMIN_SECRET` seul. La session est un cookie **HTTP-only, SameSite=Strict, signé et expirant** (8 h). Les routes `/api/admin/*` acceptent ce cookie **ou** `Authorization: Bearer <ADMIN_SECRET>` pour les scripts. Tentatives de connexion limitées (5/minute/IP).

- **Commandes** : statuts, joueur, montant, détail des jobs (statut, tentatives, horodatage, logs) et bouton **Relancer** pour un job `FAILED`.
- **Serveurs** : création (GMod, FiveM, Minecraft, Rust), clé `pgk_…` affichée une seule fois, régénération, révocation.
- **Packs** : catégories, packs (achat unique, abonnement, recharge wallet), serveurs cibles et commandes (achat / expiration / remboursement, option « joueur en ligne »). Aucun serveur coché = tous les serveurs.
- **Codes** : codes promo (% ou €, limite d'usage, expiration) et codes créateur (commission), activables/désactivables. Normalisés en majuscules.

L'admin gère la boutique la plus ancienne ; si aucune n'existe, un formulaire de création s'affiche.

## E-mails aux clients

Chaque boutique choisit d'envoyer ou non des e-mails : **Administration → E-mails**. Elle saisit son serveur SMTP (serveur, port, identifiant, mot de passe) et l'adresse d'expédition ; PayGame rédige et envoie le reste.

| Événement | E-mail |
| --- | --- |
| Paiement confirmé | confirmation de commande avec lien de suivi |
| Commande livrée | livraison effectuée |
| Remboursement | commande remboursée |
| Abonnement expiré | avantages retirés, lien vers la boutique |

- Le panier propose un champ e-mail facultatif, seulement si la boutique a activé les e-mails. Sans adresse, aucun message n'est envoyé.
- Les messages sont mis en file dans la même transaction que l'événement, puis envoyés par le worker intégré (ou par `POST /api/cron/webhooks` si `WEBHOOK_WORKER=off`). En cas d'échec : 5 nouveaux essais espacés (de 1 min à 12 h), puis statut « Échec » avec un bouton **Relancer** dans le journal.
- Le mot de passe SMTP est chiffré (AES-256-GCM) avec une clé dérivée de `API_KEY_PEPPER` : si vous changez ce secret, il faut le ressaisir.
- La page affiche un aperçu des messages tels que les clients les reçoivent, et un bouton envoie un message de test.
- Avec `MULTI_STORE=1`, un serveur SMTP sur une adresse interne est refusé.

## Plusieurs boutiques

`MULTI_STORE=1` ouvre l'inscription : chaque compte crée sa boutique (`/?store=<slug>`) et ne voit que la sienne. La connexion par `ADMIN_SECRET` reste celle de l'opérateur et ouvre la boutique la plus ancienne.

À savoir avant d'activer :

- les clés Stripe, PayPal et les adresses crypto sont celles de l'installation : **l'argent de toutes les boutiques arrive sur vos comptes**, et les reversements sont à votre charge ;
- les webhooks vers une adresse interne sont refusés (un DNS qui change entre la vérification et l'appel n'est pas couvert) ;
- il n'y a ni validation d'e-mail, ni interface d'opérateur pour suspendre une boutique.

## Front externe

Pour héberger votre propre front, utilisez ces routes (CORS ouvert, sans cookie) :

| Route | Rôle |
| --- | --- |
| `GET /api/public/stores/<slug>` | catalogue, moyens de paiement et apparence |
| `POST /api/checkout` | crée la commande et renvoie `paymentUrl` |
| `GET /api/orders/<id>` | suivi public d'une commande |
| `POST /api/wallet/balance` | solde d'un joueur à partir de son jeton |

```js
const { store } = await (await fetch("https://paygame.example/api/public/stores/ma-boutique")).json();
const res = await fetch("https://paygame.example/api/checkout", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    storeId: store.id,
    items: [{ packageId: store.packages[0].id, quantity: 1 }],
    player: { username: "Joueur", steamId64: "76561198000000000" },
    gateway: store.gateways[0],
    idempotencyKey: crypto.randomUUID(),
  }),
});
location.href = (await res.json()).paymentUrl;
```

Après le paiement, le joueur revient sur les pages de retour de PayGame (`APP_URL`).

## Tester le paiement avec la Stripe CLI

1. Renseignez `STRIPE_SECRET_KEY` (clé de test) dans `.env`.
2. Lancez l'application (`npm run dev`) puis, dans un autre terminal :
   ```sh
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
3. Copiez le `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET` et redémarrez l'application.
4. Ouvrez http://localhost:3000, ajoutez un pack au panier, payez avec la carte `4242 4242 4242 4242`.
5. La commande passe `PAID`, les `DeliveryJob` sont créés ; suivez-les dans `/admin`.

Événements gérés : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid` (renouvellement), `customer.subscription.deleted` (expiration), `charge.refunded`, `charge.dispute.created`.

## PayPal, crypto, wallet et commissions

Activez les moyens de paiement dans **Admin > Paiements** (Stripe seul par défaut). Un moyen n'est proposé que s'il est activé **et** configuré dans `.env`. `POST /api/checkout` accepte `gateway: "stripe" | "paypal" | "crypto" | "wallet"`.

Tous les webhooks vérifient la signature, sont idempotents, et n'acceptent un paiement que pour une commande de la même passerelle, au bon montant et dans la bonne devise. Les remboursements **partiels** sont ignorés (à traiter à la main).

### PayPal
Renseignez `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_ENV`. Webhook : `https://<boutique>/api/webhooks/paypal`, avec les événements `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`, `PAYMENT.SALE.COMPLETED`, `PAYMENT.SALE.REFUNDED`, `PAYMENT.SALE.REVERSED`, `CUSTOMER.DISPUTE.CREATED`, `BILLING.SUBSCRIPTION.EXPIRED`. Les codes promo ne s'appliquent pas aux abonnements PayPal.

### Crypto (LTC / USDC)
**PayGame ne surveille pas la blockchain.** Définissez `CRYPTO_WEBHOOK_SECRET` puis soit `CRYPTO_CHECKOUT_URL` (page de votre processeur ; il reçoit `order`, `amount` en centimes, `currency`, `success_url`, `cancel_url` et `sig` = HMAC de `order.amount.currency`), soit `CRYPTO_LTC_ADDRESS` / `CRYPTO_USDC_ADDRESS` (affichées à l'acheteur, taux optionnels `CRYPTO_LTC_RATE` / `CRYPTO_USDC_RATE`, fixes). La confirmation vient de :
- `POST /api/webhooks/crypto` avec l'en-tête `x-paygame-signature: t=<unix>,v1=<hmac_sha256(secret, "t.corps")>` (tolérance 5 min) et le corps `{ "id", "status": "confirmed" | "refunded" | "pending", "orderId", "txHash", "asset": "LTC" | "USDC", "amountCents", "currency" }` ;
- ou le bouton **Confirmer le paiement** de l'admin, après vérification de la transaction.

### Wallet
Les packs « Recharge wallet » créditent le solde. Un joueur dépense son solde avec un jeton personnel de 15 minutes, obtenu en jeu (`!boutique` avec l'addon GMod, ou `POST /api/wallet/token` avec la clé serveur) : un SteamID est public et ne prouve rien. Le solde ne paie ni abonnement ni recharge. Chaque mouvement est journalisé (**Admin > Wallet**) ; une commande wallet se rembourse depuis **Admin > Commandes**.

### Commissions créateurs
Calculées à la première confirmation du paiement, sur le montant réellement payé après remise, **hors recharges wallet** (la dépense du solde est commissionnée). Un remboursement les annule. Les renouvellements d'abonnement ne génèrent pas de commission. Suivi dans **Admin > Codes**.

### Mise à jour d'une base existante
Le schéma ajoute une contrainte d'unicité sur la référence de paiement : `npx prisma db push` peut demander confirmation (`--accept-data-loss` après avoir vérifié l'absence de doublons). Sans cela, le démarrage Docker d'une base existante échoue.

## Connecter un serveur de jeu

Créez le serveur dans `/admin/servers` et copiez sa clé `pgk_…`. Le serveur de jeu interroge l'API régulièrement (toutes les 5–10 s) avec `Authorization: Bearer <clé>`.

**`GET /api/delivery/queue?limit=20&online=<id1>,<id2>`** : récupère et verrouille des livraisons. `online` liste les identifiants (steamId64 / license / uuid) des joueurs connectés ; les jobs « joueur en ligne requis » ne sont renvoyés que pour eux.

```json
{ "jobs": [{ "id": "clx…", "orderId": "clx…", "command": "ulx adduserid 7656… vip",
             "trigger": "PURCHASE", "requireOnline": false, "attempt": 1,
             "player": { "username": "Tester", "steamId64": "7656…", "license": null, "uuid": null } }] }
```

**`POST /api/delivery/ack`** : confirme l'exécution (ou l'échec) avec une preuve.

```json
{ "jobId": "clx…", "success": true, "log": "ulx adduserid OK" }
```

Sans ACK avant `DELIVERY_LOCK_SECONDS`, le job est remis en file ; en cas d'échec il est rejoué avec un délai croissant jusqu'à `DELIVERY_MAX_ATTEMPTS`, puis passe `FAILED` (relançable depuis l'admin). Un ACK rejoué est sans effet.

Exemple GMod (Lua, à adapter) :

```lua
local BASE, KEY = "https://boutique.example.com", "pgk_..."
local function ack(id, ok, log)
  HTTP({ url = BASE .. "/api/delivery/ack", method = "POST", type = "application/json",
         headers = { Authorization = "Bearer " .. KEY },
         body = util.TableToJSON({ jobId = id, success = ok, log = log }) })
end
timer.Create("PayGamePoll", 10, 0, function()
  HTTP({ url = BASE .. "/api/delivery/queue", method = "GET",
         headers = { Authorization = "Bearer " .. KEY },
         success = function(code, body)
           if code ~= 200 then return end
           for _, job in ipairs(util.JSONToTable(body).jobs or {}) do
             game.ConsoleCommand(job.command .. "\n")
             ack(job.id, true, "executed: " .. job.command)
           end
         end })
end)
```

## Expiration des abonnements

Planifiez l'une de ces deux méthodes (toutes les 5 à 60 minutes) :

```sh
curl -X POST https://boutique.example.com/api/cron/subscriptions -H "Authorization: Bearer $CRON_SECRET"
# ou, sur la machine de l'application :
npm run cron:expire
```

Les abonnements échus depuis plus de `SUBSCRIPTION_GRACE_SECONDS` passent `EXPIRED` et leurs commandes **Expiration** sont mises en file (sans doublon, même si deux crons se chevauchent). La livraison d'achat encore en attente est annulée, et rien n'est retiré si un autre abonnement valide couvre le même joueur et pack. La fin signalée par Stripe (`customer.subscription.deleted`) révoque immédiatement ; un renouvellement arrivé après révocation rend l'avantage.

## Addon Garry's Mod

Un connecteur prêt à l'emploi est fourni dans [`connectors/gmod/`](connectors/gmod/README.md) : copiez-le dans `garrysmod/addons/paygame/`, puis renseignez `BaseURL` et la clé `pgk_…` dans `lua/paygame/sv_config.lua`.

## Intégration continue

`.github/workflows/ci.yml` s'exécute à chaque `push` et `pull_request` : PostgreSQL 16 en service, puis `npm ci`, génération et validation Prisma, `db push`, `tsc`, tests unitaires, tests d'intégration (un test ignoré fait échouer le job) et `npm run build`.

## Cadeaux

Dans la boutique, cochez « Offrir à un autre joueur » (ou envoyez `recipient` à `POST /api/checkout`). L'acheteur reste sur la commande (paiement, litiges) ; les commandes en jeu et les abonnements visent le bénéficiaire. Les recharges wallet ne s'offrent pas.

## Suivi de commande

`/order/<id>` (et la page de succès) affiche en direct le statut et l'avancement des livraisons, sans commandes serveur, identifiants, e-mail ni IP. Toute personne possédant le lien peut le consulter.

## API v1

Créez une clé `pgs_…` dans **Admin > Intégrations**, puis envoyez `Authorization: Bearer <clé>`.

| Route | Contenu |
| --- | --- |
| `GET /api/v1/packages` | packs actifs |
| `GET /api/v1/orders?player=<steamId64, license ou uuid>&limit=20` | commandes achetées ou reçues |
| `GET /api/v1/stats` | chiffre d'affaires, commandes par statut, livraisons en attente / en échec |

## Webhooks sortants

Configurés dans **Admin > Intégrations** : `order.paid`, `order.delivered`, `order.refunded`, `subscription.expired`. Corps : `{ "id", "type", "createdAt", "data" }`. En-têtes : `x-paygame-event`, `x-paygame-delivery`, `x-paygame-signature: t=<unix>,v1=<hmac_sha256(secret, "t.corps")>`.

```js
const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header);
const ok = Math.abs(Date.now() / 1000 - t) < 300 &&
  crypto.timingSafeEqual(Buffer.from(v1, "hex"), crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest());
```

Répondez 2xx en moins de 10 s. Sinon l'envoi est retenté après 1 min, 5 min, 30 min, 2 h et 12 h, puis passe `FAILED` (relançable). Dédupliquez sur `id`. L'application envoie la file toutes les 10 s ; avec `WEBHOOK_WORKER=off`, appelez `POST /api/cron/webhooks` (`CRON_SECRET`). Un webhook Discord natif attend un autre format : passez par un bot ou un relais.

## Sécurité en production

Avec `NODE_ENV=production`, l'application **refuse de démarrer** si `ADMIN_SECRET`, `API_KEY_PEPPER`, `CRON_SECRET`, `CRYPTO_WEBHOOK_SECRET` (ou `STRIPE_WEBHOOK_SECRET` quand Stripe est configuré) sont vides, faibles ou d'exemple. C'est le cas avec Docker : remplacez-les avant `docker compose up`.

`/api/checkout`, `/api/v1/*`, le suivi et le solde wallet sont limités en débit (`RATE_LIMIT_CHECKOUT`, `RATE_LIMIT_API`), en mémoire et par instance. Placez l'application derrière un reverse proxy qui renseigne `X-Forwarded-For`.

## Connecteurs

| Jeu | Dossier |
| --- | --- |
| Garry's Mod | [`connectors/gmod/`](connectors/gmod/README.md) |
| FiveM | [`connectors/fivem/`](connectors/fivem/README.md) |
| Minecraft (Paper / Spigot) | [`connectors/minecraft/`](connectors/minecraft/README.md) |

FiveM : copiez le dossier dans `resources/paygame/`, ajoutez `set paygame_url`, `set paygame_api_key` et `ensure paygame` à `server.cfg`. Minecraft : `mvn -f connectors/minecraft/pom.xml package`, copiez le jar dans `plugins/`, renseignez `plugins/PayGame/config.yml`.

## Ajouter une passerelle de paiement

Implémentez `PaymentProvider` (`src/lib/providers/types.ts`) : `isConfigured`, `createCheckout` et `parseWebhook` (vérifie la signature et retourne des événements normalisés). Enregistrez-la dans `src/lib/providers/index.ts`, puis ajoutez une route `api/webhooks/<nom>` qui appelle `handleWebhook`.

## Limites actuelles

- Une seule boutique gérée dans l'admin.
- Crypto : pas de surveillance on-chain ni de conversion en temps réel.
- La planification du cron d'expiration reste à configurer sur votre hébergement.
