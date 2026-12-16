"use client";

import { useRef } from "react";
import { Button, cx } from "@/components/ui/kit";
import { formatPrice, recurrenceLabel, TYPE_LABEL } from "./format";
import type { CatalogPackage } from "./types";

export function PackCard({ pkg, quantity, onAdd, onOpenCart }: { pkg: CatalogPackage; quantity: number; onAdd: () => void; onOpenCart: () => void }) {
  const details = useRef<HTMLDialogElement>(null);
  const recurring = pkg.type === "SUBSCRIPTION";
  const price = (
    <p className="font-mono text-2xl font-semibold">
      {formatPrice(pkg.priceCents, pkg.currency)}
      {recurring && <span className="ml-1 text-xs font-normal text-dim">{recurrenceLabel(pkg)}</span>}
    </p>
  );
  const action = quantity ? (
    <Button onClick={() => { details.current?.close(); onOpenCart(); }}>Voir le panier ({quantity})</Button>
  ) : (
    <Button variant="solid" onClick={onAdd}>Ajouter au panier</Button>
  );

  return (
    <li className={cx("pg-pack flex flex-col rounded-lg border bg-panel", quantity ? "border-accent" : "border-line")}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5 text-xs font-bold">
        <span className="min-w-0 truncate text-dim" title={pkg.categoryName}>{pkg.categoryName}</span>
        <span className={cx("shrink-0 font-medium", recurring ? "text-amber" : "text-accent")}>{TYPE_LABEL[pkg.type]}</span>
      </div>
      <div className="flex-1 px-5 pb-5 pt-3">
        <h3 className="break-words text-xl font-extrabold">{pkg.name}</h3>
        {pkg.description && <p className="mt-2 text-sm text-dim">{pkg.description}</p>}
        <button type="button" onClick={() => details.current?.showModal()} className="mt-3 text-sm text-accent hover:underline">
          Détails<span className="sr-only"> de {pkg.name}</span>
        </button>
      </div>
      <div className="space-y-3 px-5 pb-5">
        {price}
        <div className="grid">{action}</div>
      </div>

      <dialog ref={details} aria-label={pkg.name} className="w-[calc(100%-2rem)] max-w-md rounded-lg border border-edge bg-panel p-0 text-ink backdrop:bg-ink/50">
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h3 className="break-words text-xl font-extrabold">{pkg.name}</h3>
            <Button size="sm" onClick={() => details.current?.close()}>Fermer</Button>
          </div>
          {pkg.description && <p className="text-sm text-dim">{pkg.description}</p>}
          <dl className="divide-y divide-line border-y border-line text-sm">
            {[
              ["Catégorie", pkg.categoryName],
              ["Formule", recurring ? `Abonnement ${recurrenceLabel(pkg)}` : TYPE_LABEL[pkg.type]],
              ["Cadeau", pkg.type === "WALLET_TOPUP" ? "Non disponible" : "Possible"],
              ["Livraison", pkg.type === "WALLET_TOPUP" ? "Crédit ajouté à votre solde" : "Automatique, en jeu"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-dim">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
          {price}
          <div className="grid">{action}</div>
        </div>
      </dialog>
    </li>
  );
}
