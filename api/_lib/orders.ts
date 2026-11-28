import type { DocumentSnapshot, Transaction } from "firebase-admin/firestore";
import { db, FieldValue } from "./firebase-admin.js";
import { C } from "./collections.js";

export interface LineItem {
  productId: string;
  variantId: string;
  qty: number;
}

/** What a seller may move their part of an order to, from each status. */
export const SELLER_TRANSITIONS: Record<string, string[]> = {
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_PICKUP", "SHIPPED", "CANCELLED"],
  READY_FOR_PICKUP: ["DELIVERED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"]
};

const PROGRESS = [
  "PENDING_PAYMENT", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"
];

/** The customer's order shows the least-advanced status among its active seller parts. */
export function aggregateStatus(statuses: string[]): string {
  const active = statuses.filter((s) => s !== "CANCELLED");
  if (active.length === 0) return "CANCELLED";
  let min = PROGRESS.length - 1;
  for (const s of active) {
    const i = PROGRESS.indexOf(s);
    if (i >= 0 && i < min) min = i;
  }
  return PROGRESS[min];
}

/** Adds stock back for the given items. All product snapshots must already be read in this transaction. */
export function writeRestock(tx: Transaction, productSnaps: DocumentSnapshot[], items: LineItem[]) {
  for (const snap of productSnaps) {
    if (!snap.exists) continue;
    const mine = items.filter((i) => i.productId === snap.id);
    if (!mine.length) continue;
    const returned = mine.reduce((n, i) => n + i.qty, 0);
    const variants = ((snap.get("variants") as Array<{ variantId: string; stock: number }>) ?? []).map((v) => {
      const back = mine.filter((i) => i.variantId === v.variantId).reduce((n, i) => n + i.qty, 0);
      return back ? { ...v, stock: Number(v.stock ?? 0) + back } : v;
    });
    tx.update(snap.ref, { variants, salesCount: FieldValue.increment(-returned), updatedAt: FieldValue.serverTimestamp() });
  }
}

export async function readProducts(tx: Transaction, items: LineItem[]) {
  const ids = [...new Set(items.map((i) => i.productId))];
  return Promise.all(ids.map((id) => tx.get(db.doc(`${C.products}/${id}`))));
}

/**
 * Cancels an order that is still waiting for payment and returns its stock.
 * Safe to call more than once: it does nothing unless the order is PENDING_PAYMENT.
 */
export async function releaseUnpaidOrder(orderId: string, reason: string) {
  await db.runTransaction(async (tx) => {
    const orderRef = db.doc(`${C.orders}/${orderId}`);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists || orderSnap.get("status") !== "PENDING_PAYMENT") return;
    const sellerOrders = await tx.get(db.collection(C.sellerOrders).where("orderId", "==", orderId));
    const items = (orderSnap.get("items") as LineItem[]) ?? [];
    const productSnaps = await readProducts(tx, items);

    writeRestock(tx, productSnaps, items);
    const now = FieldValue.serverTimestamp();
    tx.update(orderRef, { status: "CANCELLED", paymentStatus: "FAILED", cancelReason: reason, updatedAt: now });
    for (const so of sellerOrders.docs) {
      tx.update(so.ref, { status: "CANCELLED", paymentStatus: "FAILED", updatedAt: now });
    }
  });
}
