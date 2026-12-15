# PayGame

Alternative open source, auto-hébergeable et sans commission à Tebex. Next.js (App Router) + Prisma + PostgreSQL + Stripe.

## Démarrage

```sh
cp .env.example .env        # puis renseigner les clés Stripe
docker compose up -d db
npx prisma db push
npm run db:seed             # données de test + clé API de test
npm run dev
```

Webhooks en local : `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
