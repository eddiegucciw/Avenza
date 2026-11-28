import { db, FieldValue } from "../_lib/firebase-admin.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";

/** Admin approves or rejects a product listing. Approval checks the seller's subscription and listing limit. */
export default handler(async (req) => {
  const { uid: adminId } = await requireRole(req, "admin");
  const body = readBody(req);
  const productId = str(body.productId, 128);
  const action = str(body.action, 20);
  const reason = str(body.reason, 500);
  if (!productId) throw new HttpError(400, "Missing product.");

  const ref = db.doc(`products/${productId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, "Product not found.");
  const p = snap.data()!;
  if (p.status !== "PENDING_APPROVAL") throw new HttpError(409, "This product is not waiting for approval.");
  const now = FieldValue.serverTimestamp();

  if (action === "approve") {
    const store = (await db.doc(`stores/${p.sellerId}`).get()).data();
    const expires = store?.subscriptionExpiresAt?.toMillis?.() ?? 0;
    if (!store || store.suspended === true) throw new HttpError(409, "This seller's store is suspended or missing.");
    if (store.subscriptionStatus !== "ACTIVE" || expires < Date.now()) {
      throw new HttpError(409, "This seller has no active subscription, so the product can't be published.");
    }
    const limit = Number(store.productLimit ?? 0);
    if (limit > 0) {
      const count = await db.collection("products").where("sellerId", "==", p.sellerId).where("status", "==", "PUBLISHED").count().get();
      if (count.data().count >= limit) throw new HttpError(409, `This seller has reached their plan limit of ${limit} published products.`);
    }
    await ref.update({ status: "PUBLISHED", rejectionReason: FieldValue.delete(), publishedAt: now, updatedAt: now });
  } else if (action === "reject") {
    await ref.update({ status: "REJECTED", rejectionReason: reason || "Not approved", updatedAt: now });
  } else {
    throw new HttpError(400, "Unknown action.");
  }

  await audit(adminId, `product.${action}`, "product", productId, { reason });
  return { ok: true };
});
