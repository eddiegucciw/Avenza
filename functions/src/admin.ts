
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
const db = admin.firestore();

export const approveSellerApplication = functions.https.onCall(async (data, ctx) => {
  if (!ctx.auth) throw new functions.https.HttpsError("unauthenticated", "Sign in required.");
  const adminSnap = await db.doc(`users/${ctx.auth.uid}`).get();
  if (!adminSnap.exists || adminSnap.data()!.role !== "admin")
    throw new functions.https.HttpsError("permission-denied", "Admins only.");

  const appId = data?.appId;
  if (!appId) throw new functions.https.HttpsError("invalid-argument", "appId required.");

  const appSnap = await db.doc(`sellerApplications/${appId}`).get();
  if (!appSnap.exists) throw new functions.https.HttpsError("not-found", "Application missing.");
  const appData = appSnap.data()!;
  if (appData.status !== "PENDING")
    throw new functions.https.HttpsError("failed-precondition", "Already reviewed.");

  await db.doc(`users/${appData.userId}`).update({
    role: "seller",
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });
  await db.doc(`sellerApplications/${appId}`).update({
    status: "APPROVED",
    reviewedBy: ctx.auth.uid,
    reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  // Seed store doc from application
  await db.doc(`stores/${appData.userId}`).set({
    storeId: appData.userId,
    sellerId: appData.userId,
    name: appData.storeName,
    slug: appData.storeName.toLowerCase().replace(/\s+/g, "-"),
    description: appData.storeDescription,
    location: appData.businessLocation,
    fulfilmentMethods: ["DELIVERY", "PICKUP"],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  return { ok: true };
});