import { GAMES, formatPrice, type ShopDraft } from "./data";

/** Aperçu illustratif d'une boutique, dans une fausse fenêtre. */
export function Storefront({ shop }: { shop: ShopDraft }) {
  const game = GAMES[shop.game];
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-bg">
      <p className="break-all border-b border-line bg-raised px-5 py-2.5 font-mono text-xs text-dim">
        votre-domaine.fr/?store=<strong className="text-ink">{shop.slug || "ma-boutique"}</strong>
      </p>
      <div className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 break-words">
            <p className="text-xl font-extrabold">{shop.name.trim() || "Ma boutique"}</p>
            <p className="text-[13px] text-dim">Serveur {game.label}</p>
          </div>
          <span className="whitespace-nowrap rounded-full bg-raised px-3 py-1 font-mono text-xs">Wallet {formatPrice(12.5, shop.currency)}</span>
        </div>
        <ul className="my-4">
          {game.products.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-4 border-t border-line py-3">
              <div className="min-w-0 break-words">
                <p className="font-bold">{p.name}</p>
                <p className="text-[13px] text-dim">{p.kind}</p>
              </div>
              <span className="whitespace-nowrap font-mono font-semibold text-accent">{formatPrice(p.price, shop.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-2.5 border-t border-line pt-3.5 text-[13px]">
          <p>
            <span className="mr-1.5 rounded-full border border-current px-2.5 text-xs font-bold text-ok">Livrée</span>
            Commande <span className="font-mono">#1042</span>, accusé reçu du serveur
          </p>
          <code className="block break-words rounded-md border border-line px-3 py-2 text-xs">{game.command}</code>
        </div>
      </div>
    </div>
  );
}
