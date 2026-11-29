import { db, FieldValue } from "../_lib/firebase-admin.js";
import { handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { normalizeKePhone, stkPush } from "../_lib/mpesa.js";
import { C } from "../_lib/collections.js";

/** Starts a seller subscription: price comes from the admin-configured plan, never from the browser. */
export default handler(async (req) => {
  const { uid } = await requireRole(req, "seller");
  const body = readBody(req);
  const planId = str(body.planId, 100);
  const pochi = body.method === "POCHI";
  const pochiCode = str(body.code, 20).toUpperCase().replace(/\s/g, "");
  const phone = normalizeKePhone(str(body.phone, 20));
  if (!planId) throw new HttpError(400, "Choose a plan.");
  if (pochi && !/^[A-Z0-9]{8,12}$/.test(pochiCode)) throw new HttpError(400, "Enter the M-PESA confirmation code from your Pochi payment.");
  if (!pochi && !phone) throw new HttpError(400, "Enter a valid Kenyan M-PESA number, e.g. 0712 345 678.");

  const [storeSnap, planSnap, settingsSnap] = await Promise.all([
    db.doc(`${C.stores}/${uid}`).get(), db.doc(`${C.subscriptionPlans}/${planId}`).get(), db.doc(`${C.platformSettings}/main`).get()
  ]);
  if (pochi && !settingsSnap.get("pochiNumber")) throw new HttpError(400, "Pochi la Biashara payments are not set up yet.");
  if (!pochi && settingsSnap.get("stkEnabled") === false) {
    throw new HttpError(400, "M-PESA prompt payments are currently unavailable. Please pay with Pochi la Biashara.");
  }
  if (!storeSnap.exists) throw new HttpError(403, "Your store has not been created yet.");
  if (storeSnap.get("suspended") === true) throw new HttpError(403, "Your store is suspended.");
  if (!planSnap.exists || planSnap.get("enabled") !== true) throw new HttpError(404, "This plan is not available.");

  const plan = planSnap.data()!;
  const amountKes = Math.round(Number(plan.priceKes));
  if (!Number.isFinite(amountKes) || amountKes < 1) throw new HttpError(400, "This plan has no valid price yet.");

  const subRef = db.collection(C.subscriptions).doc();
  const payRef = db.collection(C.subscriptionPayments).doc();
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.set(subRef, {
    sellerId: uid, planId, planName: plan.name ?? "", priceKes: amountKes,
    durationDays: Number(plan.billingPeriodDays ?? 30), productLimit: Number(plan.productLimit ?? 0),
    status: "PENDING", paymentId: payRef.id, startsAt: null, expiresAt: null, createdAt: now, updatedAt: now
  });
  batch.set(payRef, {
    type: "SUBSCRIPTION", sellerId: uid, subscriptionId: subRef.id, planId, amountKes, phone: phone ?? "",
    ...(pochi ? { method: "POCHI", mpesaReceipt: pochiCode, checkoutRequestId: `POCHI-${payRef.id}`, status: "PENDING" } : { status: "INITIATED" }),
    createdAt: now, updatedAt: now
  });
  await batch.commit();
  // Pochi: AVENZA checks the code and confirms it in Admin → Pochi payments.
  if (pochi) return { subscriptionId: subRef.id, pochi: true };

  try {
    const stk = await stkPush({ amount: amountKes, phone: phone!, reference: `SUB${subRef.id.slice(0, 8)}`.toUpperCase(), description: "AVENZA plan" });
    await payRef.update({ status: "PENDING", ...stk, updatedAt: FieldValue.serverTimestamp() });
    return { subscriptionId: subRef.id };
  } catch (e) {
    await payRef.update({ status: "FAILED", resultDesc: e instanceof Error ? e.message : "STK push failed", updatedAt: FieldValue.serverTimestamp() });
    await subRef.update({ status: "PAYMENT_FAILED", updatedAt: FieldValue.serverTimestamp() });
    throw e instanceof HttpError ? e : new HttpError(502, "We couldn't send the M-PESA prompt. Please try again.");
  }
});
