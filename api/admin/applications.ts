import { db, FieldValue } from "../_lib/firebase-admin.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";

/** Admin approves, rejects, suspends or reinstates a seller. Roles are only ever changed here, on the server. */
export default handler(async (req) => {
  const { uid: adminId } = await requireRole(req, "admin");
  const body = readBody(req);
  const applicationId = str(body.applicationId, 128);
  const action = str(body.action, 20);
  const reason = str(body.reason, 500);
  if (!applicationId) throw new HttpError(400, "Missing application.");

  const appRef = db.doc(`sellerApplications/${applicationId}`);
  const snap = await appRef.get();
  if (!snap.exists) throw new HttpError(404, "Application not found.");
  const app = snap.data()!;
  const sellerId = String(app.userId);
  const now = FieldValue.serverTimestamp();

  if (action === "approve") {
    if (app.status !== "PENDING") throw new HttpError(409, "Only pending applications can be approved.");
    const storeRef = db.doc(`stores/${sellerId}`);
    const existing = await storeRef.get();
    const batch = db.batch();
    batch.update(appRef, { status: "APPROVED", reviewedBy: adminId, reviewedAt: now, updatedAt: now });
    batch.set(db.doc(`users/${sellerId}`), { role: "seller", updatedAt: now }, { merge: true });
    batch.set(storeRef, {
      storeId: sellerId, sellerId,
      name: app.storeName ?? "", slug: String(app.storeName ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: app.storeDescription ?? "", location: app.businessLocation ?? "", logoUrl: app.logoUrl ?? "",
      fulfilmentMethods: ["DELIVERY", "PICKUP"], pickupAddress: app.businessLocation ?? "",
      suspended: false,
      ...(existing.exists ? {} : { subscriptionStatus: "NONE", subscriptionExpiresAt: null, productLimit: 0, createdAt: now }),
      updatedAt: now
    }, { merge: true });
    await batch.commit();
  } else if (action === "reject") {
    if (app.status !== "PENDING") throw new HttpError(409, "Only pending applications can be rejected.");
    await appRef.update({ status: "REJECTED", rejectionReason: reason, reviewedBy: adminId, reviewedAt: now, updatedAt: now });
  } else if (action === "suspend") {
    if (app.status !== "APPROVED") throw new HttpError(409, "Only approved sellers can be suspended.");
    const published = await db.collection("products").where("sellerId", "==", sellerId).where("status", "==", "PUBLISHED").get();
    const batch = db.batch();
    batch.update(appRef, { status: "SUSPENDED", suspensionReason: reason, updatedAt: now });
    batch.set(db.doc(`stores/${sellerId}`), { suspended: true, updatedAt: now }, { merge: true });
    // Hide their listings; nothing is deleted and existing orders stay visible.
    published.docs.slice(0, 450).forEach((d) => batch.update(d.ref, { status: "ARCHIVED", archivedReason: "SELLER_SUSPENDED", updatedAt: now }));
    await batch.commit();
  } else if (action === "reinstate") {
    if (app.status !== "SUSPENDED") throw new HttpError(409, "Only suspended sellers can be reinstated.");
    const batch = db.batch();
    batch.update(appRef, { status: "APPROVED", updatedAt: now });
    batch.set(db.doc(`stores/${sellerId}`), { suspended: false, updatedAt: now }, { merge: true });
    await batch.commit();
  } else {
    throw new HttpError(400, "Unknown action.");
  }

  await audit(adminId, `seller.${action}`, "sellerApplication", applicationId, { reason });
  return { ok: true };
});
