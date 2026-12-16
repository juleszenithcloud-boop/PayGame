'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Gift,
  Globe,
  Layers,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
  Users,
  Webhook,
  Zap,
} from 'lucide-react';

type GameType = 'gmod' | 'fivem' | 'minecraft';

const GAMES: Record<
  GameType,
  {
    label: string;
    tag: string;
    connector: string;
    idLabel: string;
    sampleCommand: string;
  }
> = {
  gmod: {
    label: "Garry's Mod",
    tag: 'DarkRP / Sandbox',
    connector: 'Addon GLua + ULX / SAM',
    idLabel: 'SteamID64 / STEAM_0:...',
    sampleCommand: 'ulx adduser STEAM_0:1:54829103 vip_plus',
  },
  fivem: {
    label: 'FiveM',
    tag: 'ESX / QBCore',
    connector: 'Ressource Lua serveur',
    idLabel: 'License FiveM',
    sampleCommand: 'pg_givepack license:8f9a21c4e9b1 pack_fondateur',
  },
  minecraft: {
    label: 'Minecraft',
    tag: 'Paper / Spigot / Velocity',
    connector: 'Plugin Java natif',
    idLabel: 'UUID / Pseudo',
    sampleCommand: 'lp user Notch parent addtemp vip 30d',
  },
};

export function Landing() {
  const [selectedGame, setSelectedGame] = useState<GameType>('gmod');
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [submitted, setSubmitted] = useState(false);
  const [installCode, setInstallCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const generatedSlug =
    storeName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mon-serveur';

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (!email.trim() || !username.trim()) return;
      setStep(2);
      return;
    }
    if (!storeName.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, installCode, currency, name: storeName.trim(), slug: generatedSlug.slice(0, 40) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPassword('');
        setSubmitted(true);
      } else setError(data.issues?.[0]?.message ?? data.message ?? 'Création impossible.');
    } catch {
      setError('Serveur injoignable.');
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141416] selection:bg-[#FF1E8A] selection:text-white">
      {/* Polices Google Fonts intégrées pour autonomie immédiate */}
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700&family=IBM+Plex+Mono:wght@400;500;600&family=Syne:wght@600;700;800&display=swap');

        .font-display {
          font-family: 'Syne', sans-serif;
        }
        .font-sans-ui {
          font-family: 'DM Sans', sans-serif;
        }
        .font-mono-code {
          font-family: 'IBM Plex Mono', monospace;
        }
      `}</style>

      {/* NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#E6E3DC] bg-[#FAF9F6]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141416] text-white">
              <Zap className="h-4 w-4 text-[#FF1E8A]" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              Pay<span className="text-[#FF1E8A]">Game</span>
            </span>
          </a>

          <nav className="hidden items-center gap-8 font-sans-ui text-sm font-medium text-[#52525B] md:flex">
            <a href="#fonctionnement" className="transition hover:text-[#141416]">
              Comment ça marche
            </a>
            <a href="#fonctionnalites" className="transition hover:text-[#141416]">
              Fonctionnalités
            </a>
            <a href="#jeux" className="transition hover:text-[#141416]">
              Connecteurs jeux
            </a>
            <a href="#creer-boutique" className="transition hover:text-[#141416]">
              Créer sa boutique
            </a>
          </nav>

          <div className="flex items-center gap-3 font-sans-ui">
            <a
              href="/admin/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#3F3F46] transition hover:bg-[#EFECE6] hover:text-[#141416]"
            >
              Connexion
            </a>
            <a
              href="#creer-boutique"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF1E8A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E01577]"
            >
              Lancer ma boutique
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="font-sans-ui">
        {/* HERO */}
        <section className="relative overflow-hidden border-b border-[#E6E3DC] pt-14 pb-20 sm:pt-20 sm:pb-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FF1E8A]/25 bg-[#FF1E8A]/10 px-3.5 py-1 text-xs font-semibold text-[#C90E68]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF1E8A]" />
                Alternative moderne & self-hosted à Tebex
              </div>

              <h1 className="font-display text-4xl leading-[1.08] font-extrabold tracking-tight text-[#141416] sm:text-5xl lg:text-[3.4rem]">
                La boutique de ton serveur,{' '}
                <span className="underline decoration-[#FF1E8A] decoration-4 underline-offset-8">
                  livrée en jeu
                </span>{' '}
                à la seconde près.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#52525B] sm:text-lg">
                Crée ta boutique en ligne pour <strong className="font-semibold text-[#141416]">Garry&apos;s Mod</strong>,{' '}
                <strong className="font-semibold text-[#141416]">FiveM</strong> ou{' '}
                <strong className="font-semibold text-[#141416]">Minecraft</strong>. Encaisse par carte, PayPal,
                crypto ou wallet joueur et exécute tes grades, abonnements VIP et packs sans intervention manuelle.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#creer-boutique"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#141416] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#27272A]"
                >
                  Créer mon compte & ma boutique
                  <ArrowRight className="h-4 w-4 text-[#FF1E8A]" />
                </a>
                <a
                  href="#fonctionnement"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D6D2C9] bg-white px-5 py-3.5 text-sm font-semibold text-[#141416] transition hover:border-[#141416]"
                >
                  Découvrir l&apos;architecture
                </a>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#52525B]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#FF1E8A]" />
                  Zéro commission imposée sur tes ventes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#FF1E8A]" />
                  Exécution atomique sans doublon
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#FF1E8A]" />
                  Webhooks signés HMAC & API v1
                </span>
              </div>
            </div>

            {/* APERÇU VISUEL TEMPS RÉEL (SOBRE & TECHNIQUE) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#DCD7CD] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF1E8A]" />
                    <span className="font-mono-code text-xs font-semibold text-[#141416]">
                      LIVE DELIVERY PIPELINE
                    </span>
                  </div>
                  <span className="rounded-md bg-[#FAF9F6] px-2 py-0.5 font-mono-code text-[11px] font-medium text-[#52525B] border border-[#E6E3DC]">
                    {GAMES[selectedGame].label}
                  </span>
                </div>

                {/* Sélecteur rapide d'aperçu jeu */}
                <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[#FAF9F6] p-1 border border-[#E6E3DC]">
                  {(Object.keys(GAMES) as GameType[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedGame(key)}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                        selectedGame === key
                          ? 'bg-[#141416] text-white'
                          : 'text-[#52525B] hover:text-[#141416]'
                      }`}
                    >
                      {GAMES[key].label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#141416]">1. Paiement confirmé</span>
                      <span className="font-mono-code font-semibold text-[#FF1E8A]">14,99 € • PAID</span>
                    </div>
                    <p className="mt-1 text-xs text-[#52525B]">
                      Pack <strong className="text-[#141416]">VIP Mensuel</strong> • Code créateur{' '}
                      <span className="font-mono-code text-[#141416]">ZENITH</span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#141416]">2. File serveur ({GAMES[selectedGame].connector})</span>
                      <span className="font-mono-code text-[11px] text-[#52525B]">ACK OK</span>
                    </div>
                    <div className="mt-2 overflow-x-auto rounded-lg bg-[#141416] px-3 py-2 font-mono-code text-[11px] text-[#F4F4F5]">
                      <span className="text-[#FF1E8A]">$</span> {GAMES[selectedGame].sampleCommand}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#FF1E8A]/25 bg-[#FF1E8A]/5 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#141416]">3. Statut joueur en jeu</span>
                    <span className="inline-flex items-center gap-1 font-mono-code font-semibold text-[#C90E68]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      DELIVERED (1.2s)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* COMMENT ÇA MARCHE */}
        <section id="fonctionnement" className="border-b border-[#E6E3DC] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono-code text-xs font-semibold tracking-wider text-[#FF1E8A] uppercase">
                Déploiement rapide
              </p>
              <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#141416] sm:text-4xl">
                De zéro à ta première vente en 3 étapes
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  num: '01',
                  title: 'Inscris-toi & configure ta boutique',
                  desc: 'Crée ton espace administrateur, choisis ton sous-domaine ou domaine, active tes moyens de paiement et personnalise tes packs.',
                },
                {
                  num: '02',
                  title: 'Relie ton serveur de jeu',
                  desc: "Installe l'addon GLua (GMod), la ressource FiveM ou le plugin Paper/Spigot avec ta clé API pgk_... sécurisée.",
                },
                {
                  num: '03',
                  title: 'Encaisse & livre automatiquement',
                  desc: 'Dès validation du paiement, les commandes sont exécutées en jeu, les renouvellements VIP sont suivis et les expirations révoquées.',
                },
              ].map((item) => (
                <div
                  key={item.num}
                  className="rounded-2xl border border-[#E6E3DC] bg-white p-6 transition hover:border-[#141416]"
                >
                  <span className="inline-flex h-8 w-10 items-center justify-center rounded-lg bg-[#141416] font-mono-code text-xs font-semibold text-[#FF1E8A]">
                    {item.num}
                  </span>
                  <h3 className="font-display mt-5 text-lg font-bold text-[#141416]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FONCTIONNALITÉS COMPLÈTES DU PROJET */}
        <section id="fonctionnalites" className="border-b border-[#E6E3DC] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono-code text-xs font-semibold tracking-wider text-[#FF1E8A] uppercase">
                  Tout est inclus
                </p>
                <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#141416] sm:text-4xl">
                  Conçu pour les vrais serveurs communautaires
                </h2>
              </div>
              <p className="max-w-md text-sm text-[#52525B]">
                Chaque brique est pensée pour éviter les pertes de revenus, les doubles livraisons et les litiges.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: RefreshCw,
                  title: 'Abonnements VIP & expirations',
                  desc: 'Renouvellements mensuels calendaires, période de grâce automatique et révocation propre du grade en jeu à expiration.',
                },
                {
                  icon: CreditCard,
                  title: 'Multi-paiements natifs',
                  desc: 'Encaisse par Carte (Stripe), PayPal, Crypto ou directement via le solde Wallet du joueur avec vérification stricte des montants.',
                },
                {
                  icon: Coins,
                  title: 'Wallet joueur & jeton sécurisé',
                  desc: 'Rechargement de crédits en boutique et dépense protégée par jeton temporaire généré en jeu via !boutique.',
                },
                {
                  icon: Gift,
                  title: 'Cadeaux entre joueurs',
                  desc: 'Un joueur peut offrir un grade ou un pack à un ami : la livraison cible le bénéficiaire tout en traçant l’acheteur.',
                },
                {
                  icon: Users,
                  title: 'Codes promo & créateurs',
                  desc: 'Remises configurables, calcul automatique des commissions créateurs sur les ventes et annulation propre en cas de remboursement.',
                },
                {
                  icon: Webhook,
                  title: 'API v1 & Webhooks HMAC',
                  desc: 'Connecte ton bot Discord, ton overlay ou ton site externe avec des événements signés, journalisés et rejouables.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-[#E6E3DC] bg-white p-6"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] text-[#141416]">
                      <Icon className="h-5 w-5 text-[#FF1E8A]" />
                    </div>
                    <h3 className="font-display mt-4 text-base font-bold text-[#141416]">{feat.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#52525B]">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* COMPATIBILITÉ JEUX */}
        <section id="jeux" className="border-b border-[#E6E3DC] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono-code text-xs font-semibold tracking-wider text-[#FF1E8A] uppercase">
                Multi-jeux
              </p>
              <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#141416]">
                Connecteurs prêts pour tes serveurs
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {(Object.keys(GAMES) as GameType[]).map((key) => {
                const game = GAMES[key];
                return (
                  <div
                    key={key}
                    className="flex flex-col justify-between rounded-2xl border border-[#E6E3DC] bg-white p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xl font-bold text-[#141416]">{game.label}</span>
                        <span className="rounded-full bg-[#FF1E8A]/10 px-2.5 py-0.5 font-mono-code text-[11px] font-semibold text-[#C90E68]">
                          {game.tag}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-[#52525B]">
                        Connecteur : <strong className="font-medium text-[#141416]">{game.connector}</strong>
                      </p>
                      <p className="mt-1 text-xs text-[#71717A]">Identifiant : {game.idLabel}</p>
                    </div>

                    <div className="mt-5 rounded-xl bg-[#FAF9F6] p-3 font-mono-code text-xs text-[#27272A] border border-[#E6E3DC]">
                      {game.sampleCommand}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* INSCRIPTION & CRÉATION DE BOUTIQUE */}
        <section id="creer-boutique" className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 rounded-3xl border border-[#DCD7CD] bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF1E8A]/10 px-3 py-1 font-mono-code text-xs font-semibold text-[#C90E68]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Démarrage immédiat
                  </span>
                  <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-[#141416]">
                    Inscris-toi et ouvre ta boutique serveur
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
                    Configure ton compte administrateur et génère instantanément l&apos;espace de vente pour ton
                    serveur de jeu. Tu pourras ajouter tes packs et ta clé serveur juste après.
                  </p>

                  <ul className="mt-6 space-y-3 text-sm text-[#3F3F46]">
                    <li className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#FF1E8A]" />
                      Tableau de bord complet (commandes, livraisons, wallet, codes)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Server className="h-4 w-4 shrink-0 text-[#FF1E8A]" />
                      Multi-serveurs supportés sur une même boutique
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 shrink-0 text-[#FF1E8A]" />
                      Clés API chiffrées et suivi public de commande intégré
                    </li>
                  </ul>
                </div>

                {/* Aperçu dynamique de la future boutique */}
                <div className="mt-8 rounded-2xl border border-[#E6E3DC] bg-[#FAF9F6] p-4">
                  <div className="flex items-center justify-between text-xs text-[#71717A]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#141416]">
                      <Store className="h-3.5 w-3.5 text-[#FF1E8A]" />
                      Aperçu de ta boutique
                    </span>
                    <span className="font-mono-code">{currency}</span>
                  </div>
                  <p className="font-display mt-2 text-lg font-bold text-[#141416]">
                    {storeName.trim() || 'Nom de ta boutique'}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono-code text-xs text-[#52525B]">
                    <Globe className="h-3.5 w-3.5 text-[#FF1E8A]" />
                    votre-domaine.fr/?store=<span className="font-semibold text-[#141416]">{generatedSlug}</span>
                  </p>
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#E6E3DC] bg-white px-2.5 py-1 text-xs font-medium text-[#3F3F46]">
                    <Layers className="h-3.5 w-3.5 text-[#FF1E8A]" />
                    Jeu principal : {GAMES[selectedGame].label}
                  </div>
                </div>
              </div>

              {/* Formulaire d'inscription + création boutique */}
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#E6E3DC] bg-[#FAF9F6] p-6 sm:p-8">
                  {submitted ? (
                    <div className="py-6">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF1E8A] text-white">
                        <Check className="h-6 w-6" />
                      </div>
                      <h3 className="font-display mt-4 text-2xl font-bold text-[#141416]">
                        Boutique « {storeName} » prête !
                      </h3>
                      <p className="mt-2 text-sm text-[#52525B]">
                        Ton espace administrateur pour <strong className="text-[#141416]">{username}</strong> (
                        {email}) est configuré pour <strong className="text-[#141416]">{GAMES[selectedGame].label}</strong>.
                      </p>

                      <div className="mt-5 rounded-xl border border-[#E6E3DC] bg-white p-4 font-mono-code text-xs text-[#27272A]">
                        <div>URL : /?store={generatedSlug}</div>
                        <div className="mt-1">Devise : {currency}</div>
                        <div className="mt-1 text-[#FF1E8A]">Statut : Prêt à connecter ton serveur</div>
                      </div>

                      <div className="mt-6 flex flex-wrap gap-3">
                        <a
                          href="/admin"
                          className="inline-flex items-center gap-2 rounded-xl bg-[#141416] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#27272A]"
                        >
                          Accéder au panel admin
                          <ArrowRight className="h-4 w-4 text-[#FF1E8A]" />
                        </a>
                        
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleCreateSubmit} className="space-y-5">
                      {/* Indicateur d'étape */}
                      <div className="flex items-center gap-3 border-b border-[#E6E3DC] pb-4 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
                            step === 1
                              ? 'bg-[#141416] text-white'
                              : 'bg-white text-[#52525B] border border-[#E6E3DC]'
                          }`}
                        >
                          <span className="font-mono-code text-[#FF1E8A]">1</span>
                          Compte créateur
                        </button>
                        <span className="text-[#A1A1AA]">/</span>
                        <button
                          type="button"
                          onClick={() => email && username && setStep(2)}
                          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
                            step === 2
                              ? 'bg-[#141416] text-white'
                              : 'bg-white text-[#52525B] border border-[#E6E3DC]'
                          }`}
                        >
                          <span className="font-mono-code text-[#FF1E8A]">2</span>
                          Configuration boutique
                        </button>
                      </div>

                      {step === 1 ? (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Pseudo administrateur
                            </label>
                            <input
                              type="text"
                              required
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              placeholder="Ex. Jules"
                              className="mt-1.5 w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 text-sm text-[#141416] outline-none transition focus:border-[#FF1E8A]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Adresse e-mail
                            </label>
                            <input
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="contact@mon-serveur.fr"
                              className="mt-1.5 w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 text-sm text-[#141416] outline-none transition focus:border-[#FF1E8A]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Mot de passe
                            </label>
                            <input
                              type="password"
                              required
                              minLength={8}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="8 caractères minimum"
                              className="mt-1.5 w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 text-sm text-[#141416] outline-none transition focus:border-[#FF1E8A]"
                            />
                          </div>

                          <button
                            type="submit"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF1E8A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#E01577]"
                          >
                            Continuer vers ma boutique
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Nom de la boutique / du serveur
                            </label>
                            <input
                              type="text"
                              required
                              value={storeName}
                              onChange={(e) => setStoreName(e.target.value)}
                              placeholder="Ex. BloumeCity RP"
                              className="mt-1.5 w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 text-sm text-[#141416] outline-none transition focus:border-[#FF1E8A]"
                            />
                            <p className="mt-1.5 font-mono-code text-xs text-[#71717A]">
                              Identifiant boutique : <span className="text-[#141416]">{generatedSlug}</span>
                            </p>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Jeu principal du serveur
                            </label>
                            <div className="mt-1.5 grid grid-cols-3 gap-2">
                              {(Object.keys(GAMES) as GameType[]).map((key) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setSelectedGame(key)}
                                  className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                                    selectedGame === key
                                      ? 'border-[#FF1E8A] bg-[#FF1E8A]/10 text-[#141416]'
                                      : 'border-[#D6D2C9] bg-white text-[#52525B] hover:border-[#141416]'
                                  }`}
                                >
                                  <div>{GAMES[key].label}</div>
                                  <div className="mt-0.5 font-normal text-[11px] text-[#71717A]">
                                    {GAMES[key].tag}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#141416]">
                              Devise principale
                            </label>
                            <select
                              value={currency}
                              onChange={(e) => setCurrency(e.target.value)}
                              className="mt-1.5 w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 font-mono-code text-sm text-[#141416] outline-none transition focus:border-[#FF1E8A]"
                            >
                              <option value="EUR">EUR (€)</option>
                              <option value="USD">USD ($)</option>
                              <option value="GBP">GBP (£)</option>
                              <option value="CAD">CAD ($)</option>
                            </select>
                          </div>

                          {process.env.NODE_ENV === 'production' && (
                            <input type="password" required value={installCode} onChange={(e) => setInstallCode(e.target.value)} placeholder="Code d'installation (ADMIN_SECRET)" aria-label="Code d'installation" className="w-full rounded-xl border border-[#D6D2C9] bg-white px-3.5 py-2.5 text-sm" />
                          )}
                          {error && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{error}</p>}

                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="rounded-xl border border-[#D6D2C9] bg-white px-4 py-3 text-sm font-semibold text-[#141416] transition hover:border-[#141416]"
                            >
                              Retour
                            </button>
                            <button
                              type="submit"
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF1E8A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#E01577]"
                            >
                              Créer ma boutique maintenant
                              <Terminal className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E6E3DC] bg-white py-10 font-sans-ui">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#141416] text-white">
              <Zap className="h-3.5 w-3.5 text-[#FF1E8A]" />
            </span>
            <span className="font-display text-base font-bold text-[#141416]">
              Pay<span className="text-[#FF1E8A]">Game</span>
            </span>
            <span className="text-xs text-[#71717A]">— Monétisation & livraison serveur</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#52525B]">
            <a href="#fonctionnement" className="hover:text-[#141416]">
              Fonctionnement
            </a>
            <a href="#fonctionnalites" className="hover:text-[#141416]">
              Fonctionnalités
            </a>
            <a href="#jeux" className="hover:text-[#141416]">
              GMod / FiveM / Minecraft
            </a>
            <a href="/admin/login" className="text-[#FF1E8A] hover:underline">
              Espace Admin
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
