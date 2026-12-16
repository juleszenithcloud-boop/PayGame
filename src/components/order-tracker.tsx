"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard, Gamepad2, Gift, Loader2, Server, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatPrice } from "./shop/format";
import type { PublicOrder } from "@/lib/order-status";

const HINT: Record<PublicOrder["status"], string> = {
  PENDING: "La passerelle n'a pas encore confirmé le paiement.",
  PAID: "Vos livraisons sont dans la file du serveur de jeu.",
  DELIVERED: "Tout a été exécuté sur le serveur de jeu.",
  PARTIALLY_DELIVERED: "Certaines livraisons ont échoué : contactez le support.",
  REFUNDED: "Cette commande a été remboursée.",
  DISPUTED: "Un litige est ouvert sur ce paiement.",
};

type State = "done" | "current" | "error" | "todo";

function steps(order: PublicOrder): { label: string; icon: typeof Check; state: State }[] {
  const s = order.status;
  const paid: State = s === "PENDING" ? "current" : s === "REFUNDED" || s === "DISPUTED" ? "error" : "done";
  const failed = s === "PARTIALLY_DELIVERED" || order.deliveries.some((d) => d.status === "FAILED");
  const queued: State = s === "DELIVERED" || s === "PARTIALLY_DELIVERED" ? "done" : s === "PAID" ? "current" : "todo";
  const delivered: State = s === "DELIVERED" ? "done" : failed && paid === "done" ? "error" : "todo";
  return [
    { label: "Paiement validé", icon: CreditCard, state: paid },
    { label: "En file serveur", icon: Server, state: queued },
    { label: "Livré en jeu", icon: Gamepad2, state: delivered },
  ];
}

const DOT: Record<State, string> = {
  done: "border-emerald-400 bg-emerald-500 text-white shadow-[0_0_18px_-2px_rgb(16_185_129/0.7)]",
  current: "border-primary bg-primary/20 text-blue-200 shadow-glow",
  error: "border-red-500 bg-red-500/15 text-red-300",
  todo: "border-border bg-card text-muted-foreground",
};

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
    <Card aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
        <StatusBadge status={order.status} />
        {live && (
          <span className="flex items-center gap-1.5 text-xs font-medium text-secondary">
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> Actualisation automatique
          </span>
        )}
        <p className="w-full text-sm text-muted-foreground">{HINT[order.status]}</p>
      </div>

      <ol className="flex flex-col gap-4 p-5 sm:flex-row sm:gap-0">
        {steps(order).map((step, i, all) => {
          const Icon = step.state === "done" ? Check : step.state === "error" ? X : step.icon;
          return (
            <li key={step.label} className="relative flex flex-1 items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
              {i < all.length - 1 && (
                <span aria-hidden className={`absolute left-[calc(50%+1.5rem)] top-5 hidden h-1 w-[calc(100%-3rem)] rounded-full sm:block ${step.state === "done" ? "bg-emerald-500" : "bg-muted"}`} />
              )}
              <span className={`grid size-10 shrink-0 place-items-center rounded-full border-2 ${DOT[step.state]}`}>
                <Icon className="size-4" aria-hidden />
              </span>
              <p className={`text-sm font-semibold ${step.state === "todo" ? "text-muted-foreground" : "text-accent"}`}>
                {step.label}
                <span className="sr-only"> ({{ done: "terminé", current: "en cours", error: "en erreur", todo: "à venir" }[step.state]})</span>
              </p>
            </li>
          );
        })}
      </ol>

      {order.deliveries.length > 0 && (
        <div className="border-t border-border p-5">
          <p className="mb-2 flex justify-between text-sm font-semibold text-accent">
            Livraisons <span className="font-mono">{done}/{order.deliveries.length}</span>
          </p>
          <ul className="space-y-1.5">
            {order.deliveries.map((d, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span>Livraison {i + 1}</span>
                <StatusBadge status={d.status} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-b-2xl border-t border-border bg-black/30 p-5 text-sm">
        <p className="font-semibold text-accent">{order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
        {order.giftFor && (
          <p className="mt-1 flex items-center gap-1.5 text-secondary">
            <Gift className="size-4" aria-hidden /> Cadeau pour {order.giftFor}
          </p>
        )}
        <div className="mt-2 flex justify-between gap-3 font-mono text-xs">
          <span className="break-all text-muted-foreground">{order.id}</span>
          <span className="font-semibold text-accent">{formatPrice(order.totalCents, order.currency)}</span>
        </div>
      </div>
    </Card>
  );
}
