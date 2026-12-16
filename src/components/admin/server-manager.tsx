"use client";

import { useState } from "react";
import { Ban, Plus, RefreshCw, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip } from "@/components/ui/tooltip";
import { RevealSecret } from "./reveal-secret";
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
  const [reveal, setReveal] = useState<{ name: string; key: string } | null>(null);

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
    <div className="space-y-4">
      {reveal && <RevealSecret key={reveal.key} title={`Clé API de « ${reveal.name} »`} value={reveal.key} onClose={() => setReveal(null)} />}

      <Card>
        <CardHeader><CardTitle><Plus /> Nouveau serveur</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
            <div>
              <Label htmlFor="srvname">Nom du serveur</Label>
              <Input id="srvname" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="DarkRP #1" />
            </div>
            <div>
              <Label htmlFor="srvgame">Jeu</Label>
              <Select id="srvgame" value={game} onChange={(e) => setGame(e.target.value as keyof typeof GAMES)}>
                {Object.entries(GAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
            <Button type="submit" disabled={busy}><Plus /> Créer</Button>
            <div className="sm:col-span-3"><ErrorLine error={error} /></div>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        {servers.length === 0 ? (
          <EmptyState icon={Server} title="Aucun serveur" description="Créez un serveur pour obtenir sa clé, puis installez le connecteur de votre jeu." />
        ) : (
          <Table>
            <TableHeader>
              <tr>
                <TableHead>Serveur</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="hidden md:table-cell">Clé</TableHead>
                <TableHead className="hidden sm:table-cell">Dernier contact</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {servers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <p className="font-semibold text-accent">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{GAMES[s.game]}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.revoked ? "danger" : s.online ? "success" : "neutral"}>{s.revoked ? "Révoqué" : s.online ? "En ligne" : "Hors ligne"}</Badge>
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs md:table-cell">…{s.apiKeyHint}</TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{s.lastSeenAt ? new Date(s.lastSeenAt).toLocaleString("fr-FR") : "Jamais"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Tooltip label="Régénérer la clé">
                        <Button variant="outline" size="icon" aria-label={`Régénérer la clé de ${s.name}`} disabled={busy} onClick={() => regenerate(s)}><RefreshCw /></Button>
                      </Tooltip>
                      {!s.revoked && (
                        <Tooltip label="Révoquer la clé">
                          <Button variant="destructive" size="icon" aria-label={`Révoquer la clé de ${s.name}`} disabled={busy} onClick={() => revoke(s)}><Ban /></Button>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
