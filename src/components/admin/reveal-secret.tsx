"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Secret affiché une seule fois : il n'existe qu'en mémoire du navigateur. */
export function RevealSecret({ title, value, onClose }: { title: string; value: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
      <p className="flex items-center gap-2 font-heading font-bold text-accent">
        <KeyRound className="size-4 text-secondary" aria-hidden /> {title}
      </p>
      <p className="mb-2 mt-1 text-xs text-amber-300">Affiché une seule fois : copiez-le maintenant.</p>
      <code className="block break-all rounded-lg border border-amber-500/30 bg-card px-3 py-2 font-mono text-sm">{value}</code>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
          }}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copié" : "Copier"}
        </Button>
        <Button size="sm" variant="outline" onClick={onClose}>J'ai sauvegardé</Button>
      </div>
    </div>
  );
}
