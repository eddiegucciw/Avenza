import { db, FieldValue } from "../_lib/firebase-admin.js";
import { handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { C } from "../_lib/collections.js";

/**
 * A seller publishes their own product straight to the shop (no admin approval).
 * The server still checks: it's their product, their store is active and paid, and they're within their plan limit.
 */
export default handler(async (req) => {
  const { uid } = await requireRole(req, "seller");
  const productId = str(readBody(req).productId, 128);
  if (!productId) throw new HttpError(400, "Missing product.");

  const ref = db.doc(`${C.products}/${productId}`);
  const [snap, storeSnap] = await Promise.all([ref.get(), db.doc(`${C.stores}/${uid}`).get()]);
  if (!snap.exists || snap.get("sellerId") !== uid) throw new HttpError(404, "Product not found.");
  const p = snap.data()!;
  if (p.status === "PUBLISHED") return { ok: true };

  const store = storeSnap.data();
  if (!store) throw new HttpError(403, "Your store hasn't been set up yet.");
  if (store.suspended === true) throw new HttpError(403, "Your store is suspended.");
  const expires = store.subscriptionExpiresAt?.toMillis?.() ?? 0;
  if (store.subscriptionStatus !== "ACTIVE" || expires < Date.now()) {
    throw new HttpError(402, "You need an active plan to publish. Your product was saved as a draft — subscribe, then publish it.");
  }

  // Basic completeness checks (the form checks these too).
  const variants = Array.isArray(p.variants) ? p.variants : [];
  if (!p.name || !p.coverImage || !(Number(p.priceKes) >= 1) || variants.length === 0) {
    throw new HttpError(400, "Add a name, price, at least one photo and one size/colour before publishing.");
  }

  const limit = Number(store.productLimit ?? 0);
  if (limit > 0) {
    const count = await db.collection(C.products).where("sellerId", "==", uid).where("status", "==", "PUBLISHED").count().get();
    if (count.data().count >= limit) {
      throw new HttpError(409, `Your plan allows ${limit} live products. Archive one or upgrade your plan. This product was saved as a draft.`);
    }
  }

  const now = FieldValue.serverTimestamp();
  await ref.update({
    status: "PUBLISHED", rejectionReason: FieldValue.delete(), publishedAt: now, updatedAt: now,
    ...(typeof p.salesCount === "number" ? {} : { salesCount: 0 })
  });
  return { ok: true };
});
