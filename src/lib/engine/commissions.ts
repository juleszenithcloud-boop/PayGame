import type { Tx } from "./delivery";

interface PaidOrder {
  id: string;
  creatorCodeId: string | null;
  subtotalCents: number;
  totalCents: number;
  currency: string;
  items: { unitPriceCents: number; quantity: number; package: { type: string } }[];
}

/**
 * Assiette : montant réellement payé, hors recharges wallet (la dépense du solde est commissionnée,
 * la recharge ne l'est pas : chaque euro ne compte qu'une fois). La remise est répartie au prorata.
 */
export function commissionBase(order: PaidOrder): number {
  if (order.subtotalCents <= 0) return 0;
  const gross = order.items
    .filter((i) => i.package.type !== "WALLET_TOPUP")
    .reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  return Math.floor((gross * order.totalCents) / order.subtotalCents);
}

/** Appelée une seule fois par commande (depuis la transition PENDING -> PAID). */
export async function recordCommission(tx: Tx, order: PaidOrder): Promise<void> {
  if (!order.creatorCodeId) return;
  const code = await tx.creatorCode.findUnique({ where: { id: order.creatorCodeId } });
  const baseCents = commissionBase(order);
  if (!code || baseCents <= 0) return;

  await tx.creatorCommission.create({
    data: {
      creatorCodeId: code.id,
      orderId: order.id,
      baseCents,
      percent: code.commissionPercent,
      amountCents: Math.floor((baseCents * Number(code.commissionPercent)) / 100),
      currency: order.currency,
    },
  });
}
