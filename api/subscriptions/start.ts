
import { db, FieldValue } from "../_lib/firebase-admin.js";
import {
  handler,
  HttpError,
  readBody,
  requireRole,
  str
} from "../_lib/http.js";
import {
  normalizeKePhone,
  stkPush
} from "../_lib/mpesa.js";
import { C } from "../_lib/collections.js";

/**
 * Starts a seller subscription using automatic M-PESA STK Push.
 * The price is always taken from the admin-configured plan.
 */
export default handler(async (req) => {
  const { uid } = await requireRole(req, "seller");

  const body = readBody(req);
  const planId = str(body.planId, 100);
  const phone = normalizeKePhone(str(body.phone, 20));

  if (!planId) {
    throw new HttpError(400, "Choose a plan.");
  }

  if (!phone) {
    throw new HttpError(
      400,
      "Enter a valid Kenyan M-PESA number, e.g. 0712 345 678."
    );
  }

  const [
    storeSnap,
    planSnap,
    settingsSnap
  ] = await Promise.all([
    db.doc(`${C.stores}/${uid}`).get(),
    db.doc(`${C.subscriptionPlans}/${planId}`).get(),
    db.doc(`${C.platformSettings}/main`).get()
  ]);

  if (!storeSnap.exists) {
    throw new HttpError(
      403,
      "Your store has not been created yet."
    );
  }

  if (storeSnap.get("suspended") === true) {
    throw new HttpError(403, "Your store is suspended.");
  }

  if (
    !planSnap.exists ||
    planSnap.get("enabled") !== true
  ) {
    throw new HttpError(
      404,
      "This plan is not available."
    );
  }

  if (settingsSnap.get("stkEnabled") === false) {
    throw new HttpError(
      400,
      "M-PESA prompt payments are currently unavailable. Please try again later."
    );
  }

  const plan = planSnap.data()!;
  const amountKes = Math.round(Number(plan.priceKes));

  if (
    !Number.isFinite(amountKes) ||
    amountKes < 1
  ) {
    throw new HttpError(
      400,
      "This plan has no valid price yet."
    );
  }

  const durationDays = Math.round(
    Number(plan.billingPeriodDays ?? 30)
  );

  if (
    !Number.isFinite(durationDays) ||
    durationDays < 1
  ) {
    throw new HttpError(
      400,
      "This plan has an invalid billing period."
    );
  }

  const subRef = db.collection(C.subscriptions).doc();
  const payRef = db.collection(C.subscriptionPayments).doc();

  const now = FieldValue.serverTimestamp();

  const batch = db.batch();

  batch.set(subRef, {
    sellerId: uid,
    planId,
    planName: plan.name ?? "",
    priceKes: amountKes,
    durationDays,
    productLimit: Number(plan.productLimit ?? 0),
    status: "PENDING",
    paymentId: payRef.id,
    startsAt: null,
    expiresAt: null,
    createdAt: now,
    updatedAt: now
  });

  batch.set(payRef, {
    type: "SUBSCRIPTION",
    method: "MPESA",
    sellerId: uid,
    subscriptionId: subRef.id,
    planId,
    amountKes,
    phone,
    status: "INITIATED",
    createdAt: now,
    updatedAt: now
  });

  await batch.commit();

  try {
    const stk = await stkPush({
      amount: amountKes,
      phone,
      reference: `SUB${subRef.id.slice(0, 8)}`.toUpperCase(),
      description: "AVENZA plan"
    });

    await payRef.update({
      status: "PENDING",
      ...stk,
      updatedAt: FieldValue.serverTimestamp()
    });

    return {
      subscriptionId: subRef.id,
      mpesa: true
    };

  } catch (e) {
    await payRef.update({
      status: "FAILED",
      resultDesc:
        e instanceof Error
          ? e.message
          : "STK push failed",
      updatedAt: FieldValue.serverTimestamp()
    });

    await subRef.update({
      status: "PAYMENT_FAILED",
      updatedAt: FieldValue.serverTimestamp()
    });

    throw e instanceof HttpError
      ? e
      : new HttpError(
          502,
          "We couldn't send the M-PESA prompt. Please try again."
        );
  }
});
