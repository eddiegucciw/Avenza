import { db, FieldValue, Timestamp } from "../_lib/firebase-admin.js";
import { notify } from "../_lib/notify.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { C } from "../_lib/collections.js";

/**
 * Admin records a seller's plan as paid outside the app (cash, bank, M-PESA to your own number…).
 * Adds one billing period of the chosen plan, starting from today or from the end of their current plan.
 * The plan price comes from the database, never from the browser.
 */
export default handler(async (req) => {
  const { uid: adminId } = await requireRole(req, "admin");
  const body = readBody(req);
  const sellerId = str(body.sellerId, 128);
  const planId = str(body.planId, 100);
  const note = str(body.note, 200);
  const periods = Math.min(12, Math.max(1, Math.floor(Number(body.periods) || 1)));
  if (!sellerId || !planId) throw new HttpError(400, "Choose a seller and a plan.");

  const storeRef = db.doc(`${C.stores}/${sellerId}`);
  const planRef = db.doc(`${C.subscriptionPlans}/${planId}`);
  const subRef = db.collection(C.subscriptions).doc();
  const payRef = db.collection(C.subscriptionPayments).doc();

  const expires = await db.runTransaction(async (tx) => {
    const [storeSnap, planSnap] = await Promise.all([tx.get(storeRef), tx.get(planRef)]);
    if (!storeSnap.exists) throw new HttpError(404, "This seller has no store yet. Approve their application first.");
    if (!planSnap.exists) throw new HttpError(404, "Plan not found.");
    const store = storeSnap.data()!;
    const plan = planSnap.data()!;

    const days = Number(plan.billingPeriodDays ?? 30) * periods;
    const amountKes = Math.round(Number(plan.priceKes ?? 0)) * periods;
    const currentExpiry = store.subscriptionStatus === "ACTIVE" && store.subscriptionExpiresAt ? store.subscriptionExpiresAt.toMillis() : 0;
    const start = Math.max(Date.now(), currentExpiry);
    const end = start + days * 86_400_000;
    const now = FieldValue.serverTimestamp();

    tx.set(subRef, {
      sellerId, planId, planName: plan.name ?? "", priceKes: amountKes, durationDays: days,
      productLimit: Number(plan.productLimit ?? 0), status: "ACTIVE", paymentId: payRef.id,
      startsAt: Timestamp.fromMillis(start), expiresAt: Timestamp.fromMillis(end),
      method: "MANUAL", createdAt: now, updatedAt: now
    });
    tx.set(payRef, {
      type: "SUBSCRIPTION", method: "MANUAL", sellerId, subscriptionId: subRef.id, planId, amountKes,
      status: "SUCCESSFUL", recordedBy: adminId, note, createdAt: now, updatedAt: now
    });
    tx.set(storeRef, {
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: Timestamp.fromMillis(end),
      subscriptionPlanId: planId,
      subscriptionPlanName: plan.name ?? null,
      productLimit: Number(plan.productLimit ?? 0),
      updatedAt: now
    }, { merge: true });
    return end;
  });

  await audit(adminId, "subscription.markPaid", "store", sellerId, { planId, periods, note });
  const until = new Date(expires).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  await notify(sellerId, "Subscription active", `Your AVENZA seller plan is paid and active until ${until}.`, "/seller/subscription");
  return { ok: true, expiresAt: expires };
});
