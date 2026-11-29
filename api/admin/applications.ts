import { db, FieldValue } from "../_lib/firebase-admin.js";
import { notify } from "../_lib/notify.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { C } from "../_lib/collections.js";

/** Admin approves, rejects, suspends or reinstates a seller. Roles are only ever changed here, on the server. */
export default handler(async (req) => {
  const { uid: adminId } = await requireRole(req, "admin");
  const body = readBody(req);
  const applicationId = str(body.applicationId, 128);
  const action = str(body.action, 20);
  const reason = str(body.reason, 500);

  // The admin opens their own store directly — no application to review.
  if (action === "selfCreate") {
    const s = (body.store ?? {}) as Record<string, unknown>;
    const storeName = str(s.storeName, 80);
    if (!storeName) throw new HttpError(400, "Enter a store name.");
    const logoUrl = typeof s.logoUrl === "string" && s.logoUrl.startsWith("data:image/") && s.logoUrl.length < 300_000 ? s.logoUrl : "";
    const location = str(s.businessLocation, 120);
    const now = FieldValue.serverTimestamp();
    const storeRef = db.doc(`${C.stores}/${adminId}`);
    const existing = await storeRef.get();
    const batch = db.batch();
    batch.set(db.doc(`${C.sellerApplications}/${adminId}`), {
      userId: adminId, email: str(s.email, 120), fullName: str(s.fullName, 80), phone: str(s.phone, 20),
      storeName, storeDescription: str(s.storeDescription, 1000), businessLocation: location,
      verificationInfo: str(s.verificationInfo, 120), logoUrl,
      status: "APPROVED", reviewedBy: adminId, reviewedAt: now, createdAt: now, updatedAt: now
    });
    batch.set(storeRef, {
      storeId: adminId, sellerId: adminId, name: storeName,
      slug: storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: str(s.storeDescription, 1000), location, logoUrl,
      fulfilmentMethods: ["DELIVERY", "PICKUP"], pickupAddress: location, suspended: false,
      ...(existing.exists ? {} : { subscriptionStatus: "NONE", subscriptionExpiresAt: null, productLimit: 0, createdAt: now }),
      updatedAt: now
    }, { merge: true });
    await batch.commit();
    await audit(adminId, "seller.selfCreate", "store", adminId, {});
    return { ok: true };
  }

  if (!applicationId) throw new HttpError(400, "Missing application.");

  const appRef = db.doc(`${C.sellerApplications}/${applicationId}`);
  const snap = await appRef.get();
  if (!snap.exists) throw new HttpError(404, "Application not found.");
  const app = snap.data()!;
  const sellerId = String(app.userId);
  const now = FieldValue.serverTimestamp();

  if (action === "approve") {
    if (app.status !== "PENDING") throw new HttpError(409, "Only pending applications can be approved.");
    const storeRef = db.doc(`${C.stores}/${sellerId}`);
    const userRef = db.doc(`${C.users}/${sellerId}`);
    const [existing, userSnap] = await Promise.all([storeRef.get(), userRef.get()]);
    const batch = db.batch();
    batch.update(appRef, { status: "APPROVED", reviewedBy: adminId, reviewedAt: now, updatedAt: now });
    // Admins keep their admin role (they can already sell); everyone else becomes a seller.
    if (userSnap.get("role") !== "admin") batch.set(userRef, { role: "seller", updatedAt: now }, { merge: true });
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
    const published = await db.collection(C.products).where("sellerId", "==", sellerId).where("status", "==", "PUBLISHED").get();
    const batch = db.batch();
    batch.update(appRef, { status: "SUSPENDED", suspensionReason: reason, updatedAt: now });
    batch.set(db.doc(`${C.stores}/${sellerId}`), { suspended: true, updatedAt: now }, { merge: true });
    // Hide their listings; nothing is deleted and existing orders stay visible.
    published.docs.slice(0, 450).forEach((d) => batch.update(d.ref, { status: "ARCHIVED", archivedReason: "SELLER_SUSPENDED", updatedAt: now }));
    await batch.commit();
  } else if (action === "reinstate") {
    if (app.status !== "SUSPENDED") throw new HttpError(409, "Only suspended sellers can be reinstated.");
    const batch = db.batch();
    batch.update(appRef, { status: "APPROVED", updatedAt: now });
    batch.set(db.doc(`${C.stores}/${sellerId}`), { suspended: false, updatedAt: now }, { merge: true });
    await batch.commit();
  } else {
    throw new HttpError(400, "Unknown action.");
  }

  await audit(adminId, `seller.${action}`, "sellerApplication", applicationId, { reason });
  const messages: Record<string, [string, string, string]> = {
    approve: ["Seller application approved", "Welcome to AVENZA! Choose a plan to start selling.", "/seller/subscription"],
    reject: ["Seller application not approved", reason || "Please review your details and apply again.", "/seller-registration"],
    suspend: ["Seller account suspended", reason || "Please contact AVENZA support.", "/more"],
    reinstate: ["Seller account reinstated", "Your store is active again.", "/seller"]
  };
  const m = messages[action];
  if (m) await notify(sellerId, m[0], m[1], m[2]);
  return { ok: true };
});
