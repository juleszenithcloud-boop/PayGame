"use client";

import { useEffect, useState } from "react";
import { Panel, Status, cx } from "@/components/ui/kit";
import type { PublicOrder } from "@/lib/order-status";
import { formatPrice } from "./shop/format";

function steps(o: PublicOrder) {
  const paid = !["PENDING", "REFUNDED", "DISPUTED"].includes(o.status);
  const delivered = o.status === "DELIVERED";
  const failed = o.status === "PARTIALLY_DELIVERED" || o.deliveries.some((d) => d.status === "FAILED");
  return [
    { label: "Paiement validé", done: paid, note: o.status === "PENDING" ? "En attente de la confirmation de la passerelle." : null },
    { label: "En file sur le serveur", done: delivered || o.status === "PARTIALLY_DELIVERED", note: o.status === "PAID" ? "Le serveur de jeu va récupérer votre commande." : null },
    { label: "Livré en jeu", done: delivered, note: failed ? "Une livraison a échoué : contactez le support." : null },
  ];
}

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

  return (
    <div className="space-y-6" aria-live="polite">
      <ol className="grid overflow-hidden rounded-lg border border-line bg-panel sm:grid-cols-3">
        {steps(order).map((s, i) => (
          <li key={s.label} className={cx("border-t-2 p-4", s.done ? "border-t-ok" : "border-t-line")}>
            <p className={cx("font-mono text-xs", s.done ? "text-ok" : "text-dim")}>{s.done ? "Terminé" : `Étape ${i + 1}`}</p>
            <p className={cx("mt-1 font-medium", !s.done && "text-dim")}>{s.label}</p>
            {s.note && <p className="mt-1 text-xs text-dim">{s.note}</p>}
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]">
        <Panel title="Commande" aside={<Status value={order.status} />}>
          <div className="space-y-3 p-4 text-sm">
            {order.items.map((i) => <p key={i.name} className="break-words">{i.quantity}× {i.name}</p>)}
            {order.giftFor && <p className="text-amber">Cadeau pour {order.giftFor}</p>}
            <p className="flex justify-between gap-3 border-t border-line pt-3">
              <span className="text-dim">Total</span>
              <span className="font-mono text-lg font-semibold">{formatPrice(order.totalCents, order.currency)}</span>
            </p>
            <p className="break-all font-mono text-xs text-dim">{order.id}</p>
          </div>
        </Panel>
        <Panel title="Livraisons">
          {order.deliveries.length === 0 ? (
            <p className="p-4 text-sm text-dim">Les livraisons apparaîtront après le paiement.</p>
          ) : (
            <ul className="divide-y divide-line">
              {order.deliveries.map((d, i) => (
                <li key={i} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="text-dim">Livraison {i + 1}</span>
                  <Status value={d.status} />
                </li>
              ))}
            </ul>
          )}
          {live && <p className="border-t border-line px-4 py-2 text-xs text-dim">Actualisation automatique.</p>}
        </Panel>
      </div>
    </div>
  );
}
