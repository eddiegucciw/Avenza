import { db, FieldValue } from "../_lib/firebase-admin.js";
import { handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";
import { notify } from "../_lib/notify.js";
import { SELLER_TRANSITIONS, aggregateStatus, readProducts, writeRestock, type LineItem } from "../_lib/orders.js";
import { C } from "../_lib/collections.js";

/** Seller moves their part of an order forward, cancels it (stock returned), or records cash received. */
export default handler(async (req) => {
  const { uid } = await requireRole(req, "seller");
  const body = readBody(req);
  const sellerOrderId = str(body.sellerOrderId, 200);
  const action = str(body.action, 40);
  if (!sellerOrderId || !action) throw new HttpError(400, "Missing order or action.");

  const result = await db.runTransaction(async (tx) => {
    const soRef = db.doc(`${C.sellerOrders}/${sellerOrderId}`);
    const soSnap = await tx.get(soRef);
    if (!soSnap.exists || soSnap.get("sellerId") !== uid) throw new HttpError(404, "Order not found.");
    const so = soSnap.data()!;
    const orderRef = db.doc(`${C.orders}/${so.orderId}`);
    const siblings = await tx.get(db.collection(C.sellerOrders).where("orderId", "==", so.orderId));
    const now = FieldValue.serverTimestamp();

    if (action === "MARK_PAID") {
      if (so.paymentMethod !== "COD") throw new HttpError(400, "Only cash-on-delivery orders are marked paid by the seller.");
      if (so.status !== "DELIVERED") throw new HttpError(400, "Mark the order as delivered first.");
      if (so.paymentStatus === "PAID") return { status: so.status };
      const allPaid = siblings.docs.every((d) =>
        d.id === soRef.id || d.get("status") === "CANCELLED" || d.get("paymentStatus") === "PAID"
      );
      tx.update(soRef, { paymentStatus: "PAID", paidAt: now, updatedAt: now });
      if (allPaid) tx.update(orderRef, { paymentStatus: "PAID", updatedAt: now });
      return { status: so.status };
    }

    const allowed = SELLER_TRANSITIONS[so.status] ?? [];
    if (!allowed.includes(action)) throw new HttpError(400, `This order can't move from ${so.status} to ${action}.`);
    if (action === "READY_FOR_PICKUP" && so.fulfilment !== "PICKUP") throw new HttpError(400, "This order is for delivery, not pickup.");
    if ((action === "SHIPPED" || action === "OUT_FOR_DELIVERY") && so.fulfilment !== "DELIVERY") {
      throw new HttpError(400, "This order is for pickup, not delivery.");
    }

    const items = (so.items as LineItem[]) ?? [];
    const productSnaps = action === "CANCELLED" ? await readProducts(tx, items) : [];

    // ---- writes ----
    if (action === "CANCELLED") writeRestock(tx, productSnaps, items);
    tx.update(soRef, {
      status: action,
      ...(action === "CANCELLED" && so.paymentStatus === "PAID" ? { refundDue: true } : {}),
      updatedAt: now
    });
    const statuses = siblings.docs.map((d) => (d.id === soRef.id ? action : String(d.get("status"))));
    tx.update(orderRef, { status: aggregateStatus(statuses), updatedAt: now });
    return { status: action, customerId: String(so.customerId), orderId: String(so.orderId), store: String(so.storeName ?? "") };
  });

  if ("customerId" in result && result.customerId) {
    const label = String(result.status).replaceAll("_", " ").toLowerCase();
    await notify(result.customerId, "Order update", `${result.store || "Your seller"} marked order #${result.orderId.slice(-8)} as ${label}.`, `/account/orders/${result.orderId}`);
  }
  return { status: result.status };
});
