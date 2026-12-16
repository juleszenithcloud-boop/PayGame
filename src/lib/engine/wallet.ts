import { db } from "../db";
import { ApiError } from "../http";
import { markOrderPaid } from "./delivery";

/**
 * Règle une commande PENDING avec le solde du joueur, en une transaction :
 * passage à PAID + jobs + débit conditionnel. Solde insuffisant => tout est annulé.
 * Retourne false si la commande était déjà réglée (rejeu / concurrence) : aucun second débit.
 */
export async function payWithWallet(orderId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const claimed = await markOrderPaid(tx, { orderId, paymentRef: `wallet_${orderId}`, subscriptionRef: null });
    if (!claimed) return false;

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    const debit = await tx.player.updateMany({
      where: { id: order.playerId, walletBalance: { gte: order.totalCents } },
      data: { walletBalance: { decrement: order.totalCents } },
    });
    if (debit.count === 0) throw new ApiError(402, "Solde wallet insuffisant", "insufficient_funds");

    await tx.walletTransaction.create({
      data: { playerId: order.playerId, orderId, type: "PURCHASE", amountCents: -order.totalCents },
    });
    return true;
  }, { timeout: 15_000 });
}
