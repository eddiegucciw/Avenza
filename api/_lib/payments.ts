import { db, FieldValue, Timestamp } from "./firebase-admin.js";
import { releaseUnpaidOrder } from "./orders.js";
import { notify, notifyMany } from "./notify.js";
import { C } from "./collections.js";

const FINAL = ["SUCCESSFUL", "FAILED", "CANCELLED", "EXPIRED"];

function statusFromResult(code: number): string {
  if (code === 0) return "SUCCESSFUL";
  if (code === 1032) return "CANCELLED"; // customer cancelled the prompt
  if (code === 1037 || code === 1019) return "EXPIRED"; // prompt timed out / transaction expired
  return "FAILED";
}

export interface PaymentOutcome {
  resultCode: number;
  resultDesc: string;
  amount?: number;
  receipt?: string;
}

async function findPayment(checkoutRequestId: string) {
  for (const collection of [C.payments, C.subscriptionPayments]) {
    const q = await db.collection(collection).where("checkoutRequestId", "==", checkoutRequestId).limit(1).get();
    if (!q.empty) return { ref: q.docs[0].ref, kind: collection === C.payments ? "ORDER" : "SUBSCRIPTION" } as const;
  }
  return null;
}

/**
 * Applies a verified M-PESA result exactly once (idempotent).
 * Used by the Daraja callback and by the manual status check.
 */
export async function applyPaymentResult(checkoutRequestId: string, outcome: PaymentOutcome) {
  const found = await findPayment(checkoutRequestId);
  if (!found) return { status: "UNKNOWN" };

  type TxResult = { status: string; alreadyFinal: boolean; note: string; orderId?: string; userId?: string; sellerIds?: string[]; planName?: string };
  const result = await db.runTransaction(async (tx): Promise<TxResult> => {
    const paySnap = await tx.get(found.ref);
    const pay = paySnap.data() ?? {};
    const now = FieldValue.serverTimestamp();
    let status = statusFromResult(outcome.resultCode);
    let note = "";

    if (FINAL.includes(pay.status)) {
      // Already processed. A success arriving after we gave up needs a human to reconcile.
      if (status === "SUCCESSFUL" && pay.status !== "SUCCESSFUL") {
        tx.update(found.ref, { needsReview: true, lateReceipt: outcome.receipt ?? null, updatedAt: now });
      }
      return { status: String(pay.status), alreadyFinal: true, note };
    }

    if (status === "SUCCESSFUL" && outcome.amount !== undefined && Math.round(outcome.amount) !== pay.amountKes) {
      status = "FAILED";
      note = "AMOUNT_MISMATCH";
    }

    const payUpdate = {
      status,
      resultCode: outcome.resultCode,
      resultDesc: outcome.resultDesc,
      mpesaReceipt: outcome.receipt ?? null,
      needsReview: note === "AMOUNT_MISMATCH",
      updatedAt: now
    };

    if (found.kind === "ORDER") {
      if (status === "SUCCESSFUL") {
        const orderRef = db.doc(`${C.orders}/${pay.orderId}`);
        const orderSnap = await tx.get(orderRef);
        const parts = await tx.get(db.collection(C.sellerOrders).where("orderId", "==", pay.orderId));
        tx.update(found.ref, payUpdate);
        if (orderSnap.get("status") === "PENDING_PAYMENT") {
          tx.update(orderRef, { status: "CONFIRMED", paymentStatus: "PAID", updatedAt: now });
          for (const p of parts.docs) tx.update(p.ref, { status: "CONFIRMED", paymentStatus: "PAID", updatedAt: now });
        }
      } else {
        tx.update(found.ref, payUpdate);
      }
      return { status, alreadyFinal: false, note, orderId: pay.orderId as string, userId: pay.customerId as string };
    }

    // Seller subscription payment
    const subRef = db.doc(`${C.subscriptions}/${pay.subscriptionId}`);
    if (status === "SUCCESSFUL") {
      const storeRef = db.doc(`${C.stores}/${pay.sellerId}`);
      const [subSnap, storeSnap] = await Promise.all([tx.get(subRef), tx.get(storeRef)]);
      const sub = subSnap.data() ?? {};
      const store = storeSnap.data() ?? {};
      const currentExpiry =
        store.subscriptionStatus === "ACTIVE" && store.subscriptionExpiresAt ? store.subscriptionExpiresAt.toMillis() : 0;
      const start = Math.max(Date.now(), currentExpiry);
      const expires = start + Number(sub.durationDays ?? 30) * 86_400_000;

      tx.update(found.ref, payUpdate);
      tx.update(subRef, {
        status: "ACTIVE",
        startsAt: Timestamp.fromMillis(start),
        expiresAt: Timestamp.fromMillis(expires),
        updatedAt: now
      });
      tx.set(storeRef, {
        subscriptionStatus: "ACTIVE",
        subscriptionExpiresAt: Timestamp.fromMillis(expires),
        subscriptionPlanId: sub.planId ?? null,
        subscriptionPlanName: sub.planName ?? null,
        productLimit: Number(sub.productLimit ?? 0),
        updatedAt: now
      }, { merge: true });
    } else {
      tx.update(found.ref, payUpdate);
      tx.update(subRef, { status: status === "CANCELLED" ? "CANCELLED" : "PAYMENT_FAILED", updatedAt: now });
    }
    return { status, alreadyFinal: false, note, userId: pay.sellerId as string };
  });

  // Release reserved stock when an order payment did not go through.
  if (found.kind === "ORDER" && !result.alreadyFinal && result.status !== "SUCCESSFUL" && result.note !== "AMOUNT_MISMATCH" && result.orderId) {
    await releaseUnpaidOrder(result.orderId, `M-PESA ${result.status.toLowerCase()}`);
  }
  // In-app notifications (best-effort).
  if (!result.alreadyFinal) {
    if (found.kind === "ORDER" && result.orderId) {
      const short = result.orderId.slice(-8);
      if (result.status === "SUCCESSFUL") {
        const order = await db.doc(`${C.orders}/${result.orderId}`).get();
        await notify(result.userId, "Payment received", `M-PESA payment for order #${short} was successful.`, `/account/orders/${result.orderId}`);
        await notifyMany((order.get("sellerIds") as string[]) ?? [], "New paid order", `Order #${short} has been paid. Please accept it.`, "/seller/orders");
      } else {
        await notify(result.userId, "Payment not completed", `M-PESA payment for order #${short} didn't go through, so the order was cancelled.`, `/account/orders/${result.orderId}`);
      }
    } else if (found.kind === "SUBSCRIPTION") {
      await notify(result.userId, result.status === "SUCCESSFUL" ? "Subscription active" : "Subscription payment failed",
        result.status === "SUCCESSFUL" ? "Your AVENZA seller plan is active. You can now publish products." : "Your plan payment didn't go through. Please try again.",
        "/seller/subscription");
    }
  }
  return { status: result.status };
}
