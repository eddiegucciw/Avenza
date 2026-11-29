import { db } from "../_lib/firebase-admin.js";
import { applyPaymentResult } from "../_lib/payments.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { C } from "../_lib/collections.js";

/**
 * Admin confirms or rejects a Pochi la Biashara payment after checking the M-PESA message.
 * Confirming activates the order / seller plan exactly like a successful M-PESA prompt;
 * rejecting cancels the order (stock is returned) or marks the plan payment failed.
 */
export default handler(async (req) => {
  const { uid: adminId } = await requireRole(req, "admin");
  const body = readBody(req);
  const paymentId = str(body.paymentId, 128);
  const kind = body.kind === "SUBSCRIPTION" ? "SUBSCRIPTION" : "ORDER";
  const action = body.action === "confirm" ? "confirm" : body.action === "reject" ? "reject" : null;
  if (!paymentId || !action) throw new HttpError(400, "Missing payment or action.");

  const ref = db.doc(`${kind === "ORDER" ? C.payments : C.subscriptionPayments}/${paymentId}`);
  const snap = await ref.get();
  if (!snap.exists || snap.get("method") !== "POCHI") throw new HttpError(404, "Pochi payment not found.");
  if (snap.get("status") !== "PENDING") throw new HttpError(409, "This payment has already been handled.");

  const result = await applyPaymentResult(String(snap.get("checkoutRequestId")), action === "confirm"
    ? { resultCode: 0, resultDesc: "Pochi payment confirmed by AVENZA", receipt: String(snap.get("mpesaReceipt") ?? "") }
    : { resultCode: 1, resultDesc: str(body.reason, 200) || "Pochi payment could not be verified" });

  await audit(adminId, `pochi.${action}`, kind === "ORDER" ? "payment" : "subscriptionPayment", paymentId, {});
  return { ok: true, status: result.status };
});
