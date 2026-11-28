import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
const db = admin.firestore();

const DELIVERY_FEE_KES = 300;

export const createOrder = functions.https.onCall(async (data, ctx) => {
  if (!ctx.auth) throw new functions.https.HttpsError("unauthenticated", "Sign in required.");
  const uid = ctx.auth.uid;
  const { items, address, fulfilment, paymentMethod } = data ?? {};
  if (!Array.isArray(items) || items.length === 0)
    throw new functions.https.HttpsError("invalid-argument", "Cart empty.");
  if (!["MPESA", "COD"].includes(paymentMethod))
    throw new functions.https.HttpsError("invalid-argument", "Invalid payment method.");
  if (!["DELIVERY", "PICKUP"].includes(fulfilment))
    throw new functions.https.HttpsError("invalid-argument", "Invalid fulfilment.");

  return db.runTransaction(async (tx) => {
    const productSnapshots: Record<string, admin.firestore.DocumentSnapshot> = {};
    let subtotalKes = 0;
    const sellerBuckets: Record<string, any[]> = {};

    for (const it of items) {
      const pid = it.productId;
      if (!productSnapshots[pid]) {
        const s = await tx.get(db.doc(`products/${pid}`));
        if (!s.exists) throw new functions.https.HttpsError("not-found", `Product ${pid} missing.`);
        productSnapshots[pid] = s;
      }
      const p = productSnapshots[pid].data()!;
      if (p.status !== "PUBLISHED")
        throw new functions.https.HttpsError("failed-precondition", `${p.name} is unavailable.`);
      const variant = (p.variants as any[]).find(v => v.variantId === it.variantId);
      if (!variant) throw new functions.https.HttpsError("failed-precondition", `Variant missing.`);
      const qty = Number(it.qty);
      if (!Number.isFinite(qty) || qty <= 0)
        throw new functions.https.HttpsError("invalid-argument", "Invalid quantity.");
      if (variant.stock < qty)
        throw new functions.https.HttpsError("failed-precondition", `${p.name} — only ${variant.stock} left.`);

      const price = p.discountedPriceKes ?? p.priceKes;
      const lineTotalKes = price * qty;
      subtotalKes += lineTotalKes;

      const line = {
        productId: pid,
        variantId: it.variantId,
        sellerId: p.sellerId,
        name: p.name,
        image: p.images?.[0]?.url ?? "",
        size: variant.size,
        colour: variant.colour,
        unitPriceKes: price,
        qty,
        lineTotalKes
      };
      (sellerBuckets[p.sellerId] ||= []).push({ line, productDoc: p, variantId: it.variantId, qty });
    }

    const deliveryKes = fulfilment === "DELIVERY" ? DELIVERY_FEE_KES : 0;
    const totalKes = subtotalKes + deliveryKes;

    const orderRef = db.collection("orders").doc();
    const orderData = {
      customerId: uid,
      customerName: address?.customerName ?? "",
      phone: address?.phone ?? "",
      deliveryAddress: address?.deliveryAddress ?? "",
      county: address?.county ?? "",
      town: address?.town ?? "",
      deliveryInstructions: address?.deliveryInstructions ?? "",
      fulfilment,
      paymentMethod,
      subtotalKes,
      deliveryKes,
      totalKes,
      paymentStatus: "UNPAID",
      status: "PENDING_PAYMENT",
      sellerIds: Object.keys(sellerBuckets),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    tx.set(orderRef, orderData);

    // Decrement stock per variant — atomic
    for (const [sellerId, entries] of Object.entries(sellerBuckets)) {
      const sellerOrderRef = orderRef.collection("sellerOrders").doc();
      const itemsOut = entries.map((e: any) => e.line);
      const sellerSubtotal = itemsOut.reduce((n: number, i: any) => n + i.lineTotalKes, 0);
      const sellerDelivery = fulfilment === "DELIVERY" ? Math.round(deliveryKes / Object.keys(sellerBuckets).length) : 0;
      tx.set(sellerOrderRef, {
        orderId: orderRef.id,
        sellerId,
        customerId: uid,
        items: itemsOut,
        subtotalKes: sellerSubtotal,
        deliveryKes: sellerDelivery,
        totalKes: sellerSubtotal + sellerDelivery,
        status: "PENDING_PAYMENT",
        paymentStatus: "UNPAID",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      for (const entry of entries) {
        const p: any = entry.productDoc;
        const variants = p.variants.map((v: any) =>
          v.variantId === entry.variantId ? { ...v, stock: v.stock - entry.qty } : v
        );
        tx.update(db.doc(`products/${p.productId ?? entry.line.productId}`), {
          variants, updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }

    return { orderId: orderRef.id, subtotalKes, deliveryKes, totalKes };
  });
});
