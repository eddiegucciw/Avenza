import { db } from "../_lib/firebase-admin.js";
import { handler, HttpError, readBody, requireUser, getProfile, str } from "../_lib/http.js";
import { stkQuery } from "../_lib/mpesa.js";
import { applyPaymentResult } from "../_lib/payments.js";
import { C } from "../_lib/collections.js";

/** Lets a customer or seller ask Daraja directly whether their pending payment went through. */
export default handler(async (req) => {
  const uid = await requireUser(req);
  const body = readBody(req);
  const orderId = str(body.orderId, 100);
  const subscriptionId = str(body.subscriptionId, 100);
  const profile = await getProfile(uid);
  const isAdmin = profile?.role === "admin";

  let paymentPath: string | null = null;
  if (orderId) {
    const order = await db.doc(`${C.orders}/${orderId}`).get();
    if (!order.exists || (order.get("customerId") !== uid && !isAdmin)) throw new HttpError(404, "Order not found.");
    paymentPath = order.get("paymentId") ? `${C.payments}/${order.get("paymentId")}` : null;
  } else if (subscriptionId) {
    const sub = await db.doc(`${C.subscriptions}/${subscriptionId}`).get();
    if (!sub.exists || (sub.get("sellerId") !== uid && !isAdmin)) throw new HttpError(404, "Subscription not found.");
    paymentPath = sub.get("paymentId") ? `${C.subscriptionPayments}/${sub.get("paymentId")}` : null;
  } else {
    throw new HttpError(400, "Missing order or subscription.");
  }
  if (!paymentPath) throw new HttpError(404, "No M-PESA payment found.");

  const pay = await db.doc(paymentPath).get();
  const status = pay.get("status") as string;
  const checkoutRequestId = pay.get("checkoutRequestId") as string | undefined;
  if (status !== "PENDING" || !checkoutRequestId) return { status };
  // Pochi la Biashara payments are confirmed by AVENZA by hand, not by M-PESA.
  if (pay.get("method") === "POCHI") return { status: "PENDING", message: "AVENZA is checking your Pochi payment. It will be confirmed shortly." };

  const q = await stkQuery(checkoutRequestId);
  if (!q.final) return { status: "PENDING", message: q.message };
  const applied = await applyPaymentResult(checkoutRequestId, { resultCode: q.resultCode, resultDesc: q.resultDesc });
  return { status: applied.status, message: q.resultDesc };
});
