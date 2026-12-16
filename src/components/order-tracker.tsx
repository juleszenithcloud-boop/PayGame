"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "./shop/format";
import type { PublicOrder } from "@/lib/order-status";

const ORDER: Record<PublicOrder["status"], { label: string; hint: string }> = {
  PENDING: { label: "En attente de paiement", hint: "La passerelle n'a pas encore confirmé le paiement." },
  PAID: { label: "Paiement confirmé", hint: "Vos livraisons sont dans la file du serveur de jeu." },
  DELIVERED: { label: "Livrée", hint: "Tout a été exécuté sur le serveur de jeu." },
  PARTIALLY_DELIVERED: { label: "Partiellement livrée", hint: "Certaines livraisons ont échoué : contactez le support." },
  REFUNDED: { label: "Remboursée", hint: "Cette commande a été remboursée." },
  DISPUTED: { label: "Litige en cours", hint: "Un litige est ouvert sur ce paiement." },
};
const JOB = { QUEUED: "En file", IN_PROGRESS: "En cours", DELIVERED: "Livré", FAILED: "Échec" } as const;

/** Rafraîchit l'état tant que la commande peut encore évoluer. */
export function OrderTracker({ initial }: { initial: PublicOrder }) {
  const [order, setOrder] = useState(initial);
  const live = order.status === "PENDING" || order.status === "PAID";

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`).catch(() => null);
      if (res?.ok) setOrder((await res.json()) as PublicOrder);
    }, 4000);
    return () => clearInterval(timer);
  }, [live, order.id]);

  const done = order.deliveries.filter((d) => d.status === "DELIVERED").length;
  return (
    <section className="space-y-5 rounded-lg border border-border bg-card p-6" aria-live="polite">
      <div>
        <p className="text-sm text-muted-foreground">Statut {live && <span className="font-mono text-xs text-secondary">· en direct</span>}</p>
        <p className="mt-1 inline-block rounded-md bg-primary px-3 py-1 font-heading text-sm font-semibold text-primary-foreground">{ORDER[order.status].label}</p>
        <p className="mt-2 text-sm text-muted-foreground">{ORDER[order.status].hint}</p>
      </div>

      {order.deliveries.length > 0 && (
        <div>
          <p className="mb-1 flex justify-between text-sm">
            <span className="font-heading font-semibold text-accent">Livraisons</span>
            <span className="font-mono">{done}/{order.deliveries.length}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${(done / order.deliveries.length) * 100}%` }} />
          </div>
          <ul className="mt-3 space-y-1">
            {order.deliveries.map((d, i) => (
              <li key={i} className="flex justify-between text-sm">
                <span>Livraison {i + 1}</span>
                <span className={`font-mono text-xs ${d.status === "FAILED" ? "text-destructive" : d.status === "DELIVERED" ? "text-primary" : "text-muted-foreground"}`}>{JOB[d.status]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-border pt-4 text-sm">
        <p>{order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
        {order.giftFor && <p className="text-secondary">Cadeau pour {order.giftFor}</p>}
        <div className="mt-2 flex justify-between gap-3 font-mono text-xs">
          <span className="break-all text-muted-foreground">{order.id}</span>
          <span className="font-semibold">{formatPrice(order.totalCents, order.currency)}</span>
        </div>
      </div>
    </section>
  );
}
