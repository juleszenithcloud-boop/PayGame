import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { createWalletToken, verifyWalletToken } from "@/lib/wallet-token";
import { commissionBase } from "./commissions";
import { markOrderPaid, refundOrder, type Tx } from "./delivery";
import { payWithWallet } from "./wallet";

vi.mock("@/lib/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

const tx = fakeDb as unknown as Tx;

function order(opts: { balance?: number; total?: number; type?: string; gateway?: string; code?: boolean } = {}) {
  const total = opts.total ?? 1000;
  const player = fakeDb.seed("player", { storeId: "s", username: "T", steamId64: "76561198000000000", license: null, uuid: null, walletBalance: opts.balance ?? 0 });
  const pkg = fakeDb.seed("package", { storeId: "s", type: opts.type ?? "ONE_TIME", walletCreditCents: opts.type === "WALLET_TOPUP" ? total : null });
  const code = opts.code ? fakeDb.seed("creatorCode", { storeId: "s", code: "C", commissionPercent: 10 }) : null;
  const o = fakeDb.seed("order", { storeId: "s", playerId: player.id, status: "PENDING", gateway: opts.gateway ?? "WALLET", couponId: null, creatorCodeId: code?.id ?? null, subtotalCents: total, totalCents: total, currency: "EUR" });
  fakeDb.seed("orderItem", { orderId: o.id, packageId: pkg.id, quantity: 1, unitPriceCents: total });
  return { player, order: o };
}
const pay = (id: string) => markOrderPaid(tx, { orderId: id, paymentRef: `ref_${id}`, subscriptionRef: null });

beforeEach(() => fakeDb.reset());

describe("dépense du solde", () => {
  it("débite une seule fois, même rejouée", async () => {
    const s = order({ balance: 1500 });
    expect(await payWithWallet(s.order.id)).toBe(true);
    expect(await payWithWallet(s.order.id)).toBe(false);
    expect(s.player.walletBalance).toBe(500);
    expect(fakeDb.tables.walletTransaction).toMatchObject([{ type: "PURCHASE", amountCents: -1000 }]);
  });

  it("solde insuffisant : rien n'est modifié", async () => {
    const s = order({ balance: 999 });
    await expect(payWithWallet(s.order.id)).rejects.toMatchObject({ status: 402 });
    expect(s.order.status).toBe("PENDING");
    expect(s.player.walletBalance).toBe(999);
    expect(fakeDb.tables.walletTransaction).toHaveLength(0);
  });

  it("le remboursement recrédite une seule fois et annule la commission", async () => {
    const s = order({ balance: 1000, code: true });
    await payWithWallet(s.order.id);
    expect(fakeDb.tables.creatorCommission).toMatchObject([{ amountCents: 100, status: "EARNED" }]);
    expect(await refundOrder(tx, s.order.id)).toBe(true);
    expect(await refundOrder(tx, s.order.id)).toBe(false);
    expect(s.player.walletBalance).toBe(1000);
    expect(fakeDb.tables.creatorCommission[0]!.status).toBe("REVERSED");
  });
});

describe("recharges et commissions", () => {
  it("journalise la recharge sans commission, puis la reprend au remboursement", async () => {
    const s = order({ type: "WALLET_TOPUP", gateway: "STRIPE", code: true });
    await pay(s.order.id);
    await pay(s.order.id);
    expect(s.player.walletBalance).toBe(1000);
    expect(fakeDb.tables.creatorCommission).toHaveLength(0);
    await refundOrder(tx, s.order.id);
    expect(s.player.walletBalance).toBe(0);
    expect(fakeDb.tables.walletTransaction.map((t) => t.type)).toEqual(["TOPUP", "TOPUP_REVERSAL"]);
  });

  it("calcule l'assiette après remise, hors recharges", () => {
    const item = (type: string, unitPriceCents: number) => ({ unitPriceCents, quantity: 1, package: { type } });
    const base = { id: "o", creatorCodeId: "c", currency: "EUR" };
    expect(commissionBase({ ...base, subtotalCents: 2000, totalCents: 1800, items: [item("ONE_TIME", 1000), item("WALLET_TOPUP", 1000)] })).toBe(900);
  });
});

describe("jeton wallet", () => {
  it("identifie le joueur, expire et résiste à la falsification", () => {
    const t = createWalletToken("p1");
    expect(verifyWalletToken(t)).toBe("p1");
    expect(verifyWalletToken(t.replace("p1", "p2"))).toBeNull();
    expect(verifyWalletToken(t, Date.now() + 16 * 60_000)).toBeNull();
    expect(verifyWalletToken("n'importe quoi")).toBeNull();
  });
});
