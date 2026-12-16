// Données d'illustration de la page d'accueil (reprises du front « PayGame - Front »).
export const GAMES = {
  gmod: {
    label: "Garry's Mod",
    connector: 'Connecteur Lua',
    command: 'ulx adduserid {steamid} vip',
    products: [
      { name: 'Grade VIP', kind: 'Abonnement mensuel', price: 7.99 },
      { name: 'Pack Fondateur', kind: 'Pack à offrir', price: 19.99 },
      { name: '500 000 $ DarkRP', kind: 'Objet en jeu', price: 4.99 },
    ],
  },
  fivem: {
    label: 'FiveM',
    connector: 'Ressource serveur',
    command: 'add_principal identifier.{license} group.vip',
    products: [
      { name: 'VIP Gold', kind: 'Abonnement mensuel', price: 9.99 },
      { name: 'Pack Véhicules', kind: 'Pack à offrir', price: 24.99 },
      { name: 'File prioritaire', kind: 'Accès 30 jours', price: 5.99 },
    ],
  },
  minecraft: {
    label: 'Minecraft',
    connector: 'Plugin serveur',
    command: 'lp user {player} parent add vip',
    products: [
      { name: 'Rang MVP', kind: 'Abonnement mensuel', price: 6.99 },
      { name: 'Kit Explorateur', kind: 'Pack à offrir', price: 12.99 },
      { name: '1 000 crédits', kind: 'Recharge wallet', price: 9.99 },
    ],
  },
} as const

export type GameId = keyof typeof GAMES
export const GAME_IDS = Object.keys(GAMES) as GameId[]

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'] as const
export type Currency = (typeof CURRENCIES)[number]

export interface ShopDraft {
  name: string
  slug: string
  game: GameId
  currency: Currency
}

export const DEMO_SHOP: ShopDraft = {
  name: 'Nova Roleplay',
  slug: 'nova-rp',
  game: 'gmod',
  currency: 'EUR',
}

export function formatPrice(amount: number, currency: Currency): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount)
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 32)
    .replace(/-+$/, '')
}
