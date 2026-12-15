"use client";

import { useState } from "react";
import { btnDanger, btnGhost, btnPrimary, card, input, label } from "./ui";
import { ErrorLine, useAdminApi } from "./use-api";

const GAMES = { GMOD: "Garry's Mod", FIVEM: "FiveM", MINECRAFT: "Minecraft", RUST: "Rust" } as const;

export interface ServerRow {
  id: string;
  name: string;
  game: keyof typeof GAMES;
  apiKeyHint: string;
  online: boolean;
  revoked: boolean;
  lastSeenAt: string | null;
}

export function ServerManager({ servers }: { servers: ServerRow[] }) {
  const { call, busy, error } = useAdminApi();
  const [name, setName] = useState("");
  const [game, setGame] = useState<keyof typeof GAMES>("GMOD");
  // Clé affichée une seule fois : elle n'existe qu'en mémoire du navigateur.
  const [reveal, setReveal] = useState<{ name: string; key: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await call<{ apiKey: string }>("servers", "POST", { name, game });
    if (res) {
      setReveal({ name, key: res.apiKey });
      setName("");
    }
  }

  async function regenerate(s: ServerRow) {
    if (!confirm(`Régénérer la clé de « ${s.name} » ? L'ancienne cessera de fonctionner.`)) return;
    const res = await call<{ apiKey: string }>(`servers/${s.id}`, "PATCH", { action: "regenerate" });
    if (res) setReveal({ name: s.name, key: res.apiKey });
  }

  async function revoke(s: ServerRow) {
    if (confirm(`Révoquer la clé de « ${s.name} » ? Le serveur ne pourra plus se connecter.`)) {
      await call(`servers/${s.id}`, "PATCH", { action: "revoke" });
    }
  }

  return (
    <div className="space-y-6">
      {reveal && (
        <div role="status" className="rounded-lg border-2 border-secondary bg-card p-5">
          <p className="font-heading text-lg font-bold text-accent">Clé API de « {reveal.name} »</p>
          <p className="mb-3 text-sm text-muted-foreground">Copiez-la maintenant : elle ne sera plus jamais affichée (seul son hash est conservé).</p>
          <code className="block break-all rounded-md bg-muted px-3 py-2 font-mono text-sm">{reveal.key}</code>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className={btnPrimary}
              onClick={async () => {
                await navigator.clipboard.writeText(reveal.key);
                setCopied(true);
              }}
            >
              {copied ? "Copiée ✓" : "Copier"}
            </button>
            <button type="button" className={btnGhost} onClick={() => { setReveal(null); setCopied(false); }}>J'ai sauvegardé la clé</button>
          </div>
        </div>
      )}

      <form onSubmit={create} className={`${card} grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end`}>
        <div>
          <label htmlFor="srvname" className={label}>Nom du serveur</label>
          <input id="srvname" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="srvgame" className={label}>Jeu</label>
          <select id="srvgame" value={game} onChange={(e) => setGame(e.target.value as keyof typeof GAMES)} className={input}>
            {Object.entries(GAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button type="submit" disabled={busy} className={btnPrimary}>Créer le serveur</button>
        <div className="sm:col-span-3"><ErrorLine error={error} /></div>
      </form>

      {servers.length === 0 ? (
        <p className="rounded-md bg-muted px-4 py-6 text-center text-sm text-muted-foreground">Aucun serveur connecté pour l'instant.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {servers.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-heading font-semibold text-accent">{s.name} <span className="font-body text-xs font-normal text-muted-foreground">· {GAMES[s.game]}</span></p>
                <p className="font-mono text-xs text-muted-foreground">
                  clé …{s.apiKeyHint} · {s.revoked ? "RÉVOQUÉE" : s.online ? "en ligne" : "hors ligne"}
                  {s.lastSeenAt && ` · vu ${new Date(s.lastSeenAt).toLocaleString("fr-FR")}`}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy} className={btnGhost} onClick={() => regenerate(s)}>Régénérer</button>
                {!s.revoked && <button type="button" disabled={busy} className={btnDanger} onClick={() => revoke(s)}>Révoquer</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
