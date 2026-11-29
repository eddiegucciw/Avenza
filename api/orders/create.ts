import type { DocumentData } from "firebase-admin/firestore";
import { db, FieldValue } from "../_lib/firebase-admin.js";
import { handler, HttpError, readBody, requireUser, getProfile, str } from "../_lib/http.js";
import { assertMpesaConfigured, normalizeKePhone, stkPush } from "../_lib/mpesa.js";
import { releaseUnpaidOrder, type LineItem } from "../_lib/orders.js";
import { notify, notifyMany } from "../_lib/notify.js";
import { C } from "../_lib/collections.js";

type Variant = { variantId: string; size: string; colour: string; sku?: string; stock: number };

function parseItems(raw: unknown): LineItem[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new HttpError(400, "Your cart is empty.");
  if (raw.length > 50) throw new HttpError(400, "Too many items in one order.");
  const merged = new Map<string, LineItem>();
  for (const r of raw as Array<Record<string, unknown>>) {
    const productId = str(r?.productId, 100);
    const variantId = str(r?.variantId, 100);
    const qty = Number(r?.qty);
    if (!productId || !variantId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new HttpError(400, "Your cart contains an invalid item. Please review it.");
    }
    const key = `${productId}|${variantId}`;
    const prev = merged.get(key);
    merged.set(key, { productId, variantId, qty: (prev?.qty ?? 0) + qty });
  }
  return [...merged.values()];
}

export default handler(async (req) => {
  const uid = await requireUser(req);
  const profile = await getProfile(uid);
  if (!profile) throw new HttpError(403, "Please finish creating your account first.");
  if (profile.suspended === true) throw new HttpError(403, "Your account is suspended.");

  const body = readBody(req);
  const items = parseItems(body.items);
  const fulfilment = body.fulfilment === "PICKUP" ? "PICKUP" : body.fulfilment === "DELIVERY" ? "DELIVERY" : null;
  const paymentMethod = body.paymentMethod === "COD" ? "COD" : body.paymentMethod === "MPESA" ? "MPESA"
    : body.paymentMethod === "POCHI" ? "POCHI" : null;
  // Pochi la Biashara: the customer sends the money themselves and gives us the M-PESA confirmation code.
  const pochiCode = str(body.pochiCode, 20).toUpperCase().replace(/\s/g, "");
  if (paymentMethod === "POCHI" && !/^[A-Z0-9]{8,12}$/.test(pochiCode)) {
    throw new HttpError(400, "Enter the M-PESA confirmation code from your Pochi payment (e.g. SKL4ABC12D).");
  }
  if (!fulfilment) throw new HttpError(400, "Choose delivery or pickup.");
  if (!paymentMethod) throw new HttpError(400, "Choose a payment method.");

  const c = (body.customer ?? {}) as Record<string, unknown>;
  const customer = {
    customerName: str(c.name, 80),
    phone: normalizeKePhone(str(c.phone, 20)),
    deliveryAddress: str(c.address, 200),
    county: str(c.county, 60),
    town: str(c.town, 60),
    deliveryInstructions: str(c.instructions, 300)
  };
  // Delivery pin chosen on the map (Kenya only).
  const loc = (body.location ?? null) as { lat?: unknown; lng?: unknown } | null;
  const lat = Number(loc?.lat), lng = Number(loc?.lng);
  const deliveryLocation = Number.isFinite(lat) && Number.isFinite(lng) && lat > -5.5 && lat < 5.5 && lng > 33.5 && lng < 42.5
    ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 }
    : null;
  if (fulfilment === "DELIVERY" && !deliveryLocation) {
    throw new HttpError(400, "Pin your delivery location on the map.");
  }
  if (!customer.customerName) throw new HttpError(400, "Enter your name.");
  if (!customer.phone) throw new HttpError(400, "Enter a valid Kenyan phone number, e.g. 0712 345 678.");
  if (fulfilment === "DELIVERY" && (!customer.deliveryAddress || !customer.county || !customer.town)) {
    throw new HttpError(400, "Enter your delivery address, town and county.");
  }
  if (paymentMethod === "MPESA") assertMpesaConfigured();

  const orderRef = db.collection(C.orders).doc();

  const { totalKes, sellerIds: orderSellers } = await db.runTransaction(async (tx) => {
    // ---- reads ----
    const settings = (await tx.get(db.doc(`${C.platformSettings}/main`))).data() ?? {};
    if (paymentMethod === "COD" && settings.codEnabled === false) {
      throw new HttpError(400, "Cash on delivery is currently unavailable.");
    }
    if (paymentMethod === "POCHI" && !settings.pochiNumber) {
      throw new HttpError(400, "Pochi la Biashara payments are not set up yet.");
    }
    if (paymentMethod === "MPESA" && settings.stkEnabled === false) {
      throw new HttpError(400, "M-PESA prompt payments are currently unavailable. Please choose another payment method.");
    }
    const feePerSeller = fulfilment === "DELIVERY" ? Math.max(0, Math.round(Number(settings.deliveryFeeKes ?? 0))) : 0;

    const productIds = [...new Set(items.map((i) => i.productId))];
    const productSnaps = await Promise.all(productIds.map((id) => tx.get(db.doc(`${C.products}/${id}`))));
    const products = new Map<string, DocumentData>();
    for (const s of productSnaps) {
      if (!s.exists || s.get("status") !== "PUBLISHED") {
        throw new HttpError(409, "An item in your cart is no longer available. Please remove it and try again.");
      }
      products.set(s.id, s.data()!);
    }

    const sellerIds = [...new Set([...products.values()].map((p) => String(p.sellerId)))];
    const storeSnaps = await Promise.all(sellerIds.map((id) => tx.get(db.doc(`${C.stores}/${id}`))));
    const stores = new Map<string, DocumentData>();
    for (const s of storeSnaps) {
      const store = s.data();
      const expires = store?.subscriptionExpiresAt?.toMillis?.() ?? 0;
      if (!store || store.suspended === true || store.subscriptionStatus !== "ACTIVE" || expires < Date.now()) {
        throw new HttpError(409, "A seller in your cart is not accepting orders right now. Please remove their items.");
      }
      const methods: string[] = store.fulfilmentMethods ?? [];
      const ok = fulfilment === "PICKUP" ? methods.includes("PICKUP") : methods.includes("DELIVERY") || methods.includes("SELLER_DELIVERY");
      if (!ok) {
        throw new HttpError(409, `${store.name ?? "A seller"} does not offer ${fulfilment === "PICKUP" ? "pickup" : "delivery"}.`);
      }
      stores.set(s.id, store);
    }

    // ---- compute (server-side prices and stock only) ----
    const variantState = new Map<string, Variant[]>();
    for (const [id, p] of products) variantState.set(id, ((p.variants as Variant[]) ?? []).map((v) => ({ ...v })));

    const bySeller = new Map<string, Array<Record<string, unknown>>>();
    const allLines: Array<Record<string, unknown>> = [];
    let subtotalKes = 0;

    for (const it of items) {
      const p = products.get(it.productId)!;
      const v = variantState.get(it.productId)!.find((x) => x.variantId === it.variantId);
      if (!v) throw new HttpError(409, `The selected size/colour of ${p.name} is no longer available.`);
      if (Number(v.stock) < it.qty) {
        throw new HttpError(409, `Only ${Math.max(0, Number(v.stock))} left of ${p.name} (${v.size} / ${v.colour}).`);
      }
      v.stock = Number(v.stock) - it.qty;

      const base = Math.round(Number(p.priceKes));
      const disc = Number(p.discountedPriceKes);
      const unitPriceKes = Number.isFinite(disc) && disc > 0 && disc < base ? Math.round(disc) : base;
      const lineTotalKes = unitPriceKes * it.qty;
      subtotalKes += lineTotalKes;

      const line = {
        productId: it.productId, variantId: it.variantId, sellerId: String(p.sellerId),
        name: String(p.name), image: typeof p.thumbnail === "string" ? p.thumbnail : "", size: v.size, colour: v.colour,
        unitPriceKes, qty: it.qty, lineTotalKes
      };
      allLines.push(line);
      const list = bySeller.get(line.sellerId) ?? [];
      list.push(line);
      bySeller.set(line.sellerId, list);
    }

    const deliveryKes = feePerSeller * bySeller.size;
    const total = subtotalKes + deliveryKes;
    if (total < 1) throw new HttpError(400, "Order total must be at least KES 1.");

    // ---- writes ----
    const now = FieldValue.serverTimestamp();
    const status = paymentMethod === "COD" ? "CONFIRMED" : "PENDING_PAYMENT";
    const paymentStatus = paymentMethod === "COD" ? "UNPAID" : "PENDING";

    tx.set(orderRef, {
      customerId: uid, ...customer, deliveryLocation: fulfilment === "DELIVERY" ? deliveryLocation : null,
      fulfilment, paymentMethod,
      items: allLines, sellerIds: [...bySeller.keys()],
      subtotalKes, deliveryKes, totalKes: total,
      status, paymentStatus, createdAt: now, updatedAt: now
    });

    for (const [sellerId, lines] of bySeller) {
      const sub = lines.reduce((n, l) => n + Number(l.lineTotalKes), 0);
      const store = stores.get(sellerId)!;
      tx.set(db.doc(`${C.sellerOrders}/${orderRef.id}_${sellerId}`), {
        orderId: orderRef.id, sellerId, customerId: uid, storeName: store.name ?? "",
        pickupAddress: fulfilment === "PICKUP" ? store.pickupAddress ?? store.location ?? "" : "",
        ...customer, deliveryLocation: fulfilment === "DELIVERY" ? deliveryLocation : null,
        fulfilment, paymentMethod, items: lines,
        subtotalKes: sub, deliveryKes: feePerSeller, totalKes: sub + feePerSeller,
        status, paymentStatus, createdAt: now, updatedAt: now
      });
    }

    for (const [productId, variants] of variantState) {
      const sold = items.filter((i) => i.productId === productId).reduce((n, i) => n + i.qty, 0);
      tx.update(db.doc(`${C.products}/${productId}`), { variants, salesCount: FieldValue.increment(sold), updatedAt: now });
    }
    return { totalKes: total, sellerIds: [...bySeller.keys()] };
  });

  if (paymentMethod === "COD") {
    const short = orderRef.id.slice(-8);
    await notifyMany(orderSellers, "New order", `Order #${short} (cash on delivery) is waiting for you to accept.`, "/seller/orders");
    await notify(uid, "Order placed", `Order #${short} is confirmed. Pay cash when it arrives.`, `/account/orders/${orderRef.id}`);
    return { orderId: orderRef.id };
  }

  // ---- Pochi la Biashara: record the customer's code; AVENZA confirms it in Admin → Pochi payments ----
  if (paymentMethod === "POCHI") {
    const payRef = db.collection(C.payments).doc();
    await payRef.set({
      type: "ORDER", method: "POCHI", orderId: orderRef.id, customerId: uid, amountKes: totalKes, phone: customer.phone,
      mpesaReceipt: pochiCode, checkoutRequestId: `POCHI-${payRef.id}`,
      status: "PENDING", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
    });
    await orderRef.update({ paymentId: payRef.id, pochiCode });
    await notify(uid, "Payment being checked", `We received your Pochi code ${pochiCode} for order #${orderRef.id.slice(-8)}. We'll confirm it shortly.`, `/account/orders/${orderRef.id}`);
    return { orderId: orderRef.id };
  }

  // ---- M-PESA: send the STK push; if it fails, cancel and release stock ----
  const paymentRef = db.collection(C.payments).doc();
  await paymentRef.set({
    type: "ORDER", orderId: orderRef.id, customerId: uid, amountKes: totalKes, phone: customer.phone,
    status: "INITIATED", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
  });
  try {
    const stk = await stkPush({
      amount: totalKes, phone: customer.phone!, reference: `AVZ${orderRef.id.slice(0, 8)}`.toUpperCase(),
      description: "AVENZA order"
    });
    await paymentRef.update({ status: "PENDING", ...stk, updatedAt: FieldValue.serverTimestamp() });
    await orderRef.update({ paymentId: paymentRef.id, checkoutRequestId: stk.checkoutRequestId });
    return { orderId: orderRef.id, mpesa: true };
  } catch (e) {
    await paymentRef.update({ status: "FAILED", resultDesc: e instanceof Error ? e.message : "STK push failed", updatedAt: FieldValue.serverTimestamp() });
    await releaseUnpaidOrder(orderRef.id, "M-PESA prompt could not be sent");
    const msg = e instanceof HttpError ? e.message : "We couldn't send the M-PESA prompt.";
    throw new HttpError(502, `${msg} Your order was cancelled and you were not charged.`);
  }
});
