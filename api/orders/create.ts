
import type { DocumentData } from "firebase-admin/firestore";
import { db, FieldValue } from "../_lib/firebase-admin.js";
import {
  handler,
  HttpError,
  readBody,
  requireUser,
  getProfile,
  str
} from "../_lib/http.js";
import {
  assertMpesaConfigured,
  normalizeKePhone,
  stkPush
} from "../_lib/mpesa.js";
import {
  releaseUnpaidOrder,
  type LineItem
} from "../_lib/orders.js";
import { notify, notifyMany } from "../_lib/notify.js";
import { C } from "../_lib/collections.js";

type Variant = {
  variantId: string;
  size: string;
  colour: string;
  sku?: string;
  stock: number;
};

type OrderLine = {
  productId: string;
  variantId: string;
  sellerId: string;
  name: string;
  image: string;
  size: string;
  colour: string;
  unitPriceKes: number;
  qty: number;
  lineTotalKes: number;
};

function parseItems(raw: unknown): LineItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, "Your cart is empty.");
  }

  if (raw.length > 50) {
    throw new HttpError(400, "Too many items in one order.");
  }

  const merged = new Map<string, LineItem>();

  for (const value of raw) {
    const item = (value ?? {}) as Record<string, unknown>;
    const productId = str(item.productId, 100);
    const variantId = str(item.variantId, 100);
    const qty = Number(item.qty);

    if (
      !productId ||
      !variantId ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 50
    ) {
      throw new HttpError(
        400,
        "Your cart contains an invalid item. Please review it."
      );
    }

    const key = `${productId}|${variantId}`;
    const previous = merged.get(key);

    const nextQty = (previous?.qty ?? 0) + qty;

    if (nextQty > 50) {
      throw new HttpError(
        400,
        "The quantity of an item cannot exceed 50."
      );
    }

    merged.set(key, {
      productId,
      variantId,
      qty: nextQty
    });
  }

  return [...merged.values()];
}

function money(value: unknown): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount);
}

export default handler(async (req) => {
  const uid = await requireUser(req);
  const profile = await getProfile(uid);

  if (!profile) {
    throw new HttpError(
      403,
      "Please finish creating your account first."
    );
  }

  if (profile.suspended === true) {
    throw new HttpError(403, "Your account is suspended.");
  }

  const body = readBody(req);
  const items = parseItems(body.items);

  const fulfilment =
    body.fulfilment === "PICKUP"
      ? "PICKUP"
      : body.fulfilment === "DELIVERY"
        ? "DELIVERY"
        : null;

  const paymentMethod =
    body.paymentMethod === "MPESA"
      ? "MPESA"
      : body.paymentMethod === "COD"
        ? "COD"
        : null;

  if (!fulfilment) {
    throw new HttpError(400, "Choose delivery or pickup.");
  }

  if (!paymentMethod) {
    throw new HttpError(
      400,
      "Choose M-PESA or cash on delivery."
    );
  }

  const customerInput =
    (body.customer ?? {}) as Record<string, unknown>;

  const customer = {
    customerName: str(customerInput.name, 80),
    phone: normalizeKePhone(str(customerInput.phone, 20)),
    deliveryAddress: str(customerInput.address, 200),
    county: str(customerInput.county, 60),
    town: str(customerInput.town, 60),
    deliveryInstructions: str(customerInput.instructions, 300)
  };

  const location = (body.location ?? null) as {
    lat?: unknown;
    lng?: unknown;
  } | null;

  const lat = Number(location?.lat);
  const lng = Number(location?.lng);

  const deliveryLocation =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat > -5.5 &&
    lat < 5.5 &&
    lng > 33.5 &&
    lng < 42.5
      ? {
          lat: Math.round(lat * 1_000_000) / 1_000_000,
          lng: Math.round(lng * 1_000_000) / 1_000_000
        }
      : null;

  if (!customer.customerName) {
    throw new HttpError(400, "Enter your full name.");
  }

  if (!customer.phone) {
    throw new HttpError(
      400,
      "Enter a valid Kenyan phone number."
    );
  }

  if (fulfilment === "DELIVERY") {
    if (!deliveryLocation) {
      throw new HttpError(
        400,
        "Pin your delivery location on the map."
      );
    }

    if (
      !customer.deliveryAddress ||
      !customer.county ||
      !customer.town
    ) {
      throw new HttpError(
        400,
        "Enter your delivery address, town and county."
      );
    }
  }

  if (paymentMethod === "MPESA") {
    assertMpesaConfigured();
  }

  const orderRef = db.collection(C.orders).doc();
  const paymentRef =
    paymentMethod === "MPESA"
      ? db.collection(C.payments).doc()
      : null;

  const result = await db.runTransaction(async (tx) => {
    // Read platform settings first.
    const settingsSnap = await tx.get(
      db.doc(`${C.platformSettings}/main`)
    );

    const settings = settingsSnap.data() ?? {};

    if (
      paymentMethod === "COD" &&
      settings.codEnabled === false
    ) {
      throw new HttpError(
        400,
        "Cash on delivery is currently unavailable."
      );
    }

    if (
      paymentMethod === "MPESA" &&
      settings.stkEnabled === false
    ) {
      throw new HttpError(
        400,
        "M-PESA payments are currently unavailable."
      );
    }

    const deliveryFeePerSeller =
      fulfilment === "DELIVERY"
        ? money(settings.deliveryFeeKes)
        : 0;

    // Read all product documents before writing anything.
    const productIds = [
      ...new Set(items.map((item) => item.productId))
    ];

    const productSnaps = await Promise.all(
      productIds.map((id) =>
        tx.get(db.doc(`${C.products}/${id}`))
      )
    );

    const products = new Map<string, DocumentData>();

    for (const snapshot of productSnaps) {
      if (
        !snapshot.exists ||
        snapshot.get("status") !== "PUBLISHED"
      ) {
        throw new HttpError(
          409,
          "An item in your cart is no longer available. Please remove it and try again."
        );
      }

      products.set(snapshot.id, snapshot.data()!);
    }

    const sellerIds = [
      ...new Set(
        [...products.values()].map((product) =>
          String(product.sellerId ?? "")
        )
      )
    ];

    if (sellerIds.some((id) => !id)) {
      throw new HttpError(
        409,
        "A product has an invalid seller record."
      );
    }

    // Read every seller store before transaction writes.
    const storeSnaps = await Promise.all(
      sellerIds.map((id) =>
        tx.get(db.doc(`${C.stores}/${id}`))
      )
    );

    const stores = new Map<string, DocumentData>();

    for (const snapshot of storeSnaps) {
      const store = snapshot.data();

      const expiry =
        store?.subscriptionExpiresAt?.toMillis?.() ?? 0;

      if (
        !store ||
        store.suspended === true ||
        store.subscriptionStatus !== "ACTIVE" ||
        expiry < Date.now()
      ) {
        throw new HttpError(
          409,
          "A seller in your cart is not accepting orders right now. Please remove their items."
        );
      }

      const methods = Array.isArray(store.fulfilmentMethods)
        ? store.fulfilmentMethods
        : [];

      const offersFulfilment =
        fulfilment === "PICKUP"
          ? methods.includes("PICKUP")
          : methods.includes("DELIVERY") ||
            methods.includes("SELLER_DELIVERY");

      if (!offersFulfilment) {
        throw new HttpError(
          409,
          `${store.name ?? "A seller"} does not offer ${
            fulfilment === "PICKUP" ? "pickup" : "delivery"
          }.`
        );
      }

      stores.set(snapshot.id, store);
    }

    // Prepare updated product variants and order lines.
    const variantState = new Map<string, Variant[]>();

    for (const [productId, product] of products) {
      variantState.set(
        productId,
        Array.isArray(product.variants)
          ? (product.variants as Variant[]).map((variant) => ({
              ...variant
            }))
          : []
      );
    }

    const allLines: OrderLine[] = [];
    const bySeller = new Map<string, OrderLine[]>();
    let subtotalKes = 0;

    for (const item of items) {
      const product = products.get(item.productId)!;
      const variants = variantState.get(item.productId)!;

      const variant = variants.find(
        (entry) => entry.variantId === item.variantId
      );

      if (!variant) {
        throw new HttpError(
          409,
          `The selected size or colour of ${product.name ?? "this product"} is unavailable.`
        );
      }

      const availableStock = Number(variant.stock ?? 0);

      if (
        !Number.isInteger(availableStock) ||
        availableStock < item.qty
      ) {
        throw new HttpError(
          409,
          `Insufficient stock for ${product.name ?? "this product"}.`
        );
      }

      const basePrice = money(product.priceKes);
      const discountedPrice = Number(product.discountedPriceKes);

      if (basePrice < 1) {
        throw new HttpError(
          409,
          `${product.name ?? "A product"} has an invalid price.`
        );
      }

      const unitPriceKes =
        Number.isFinite(discountedPrice) &&
        discountedPrice > 0 &&
        discountedPrice < basePrice
          ? Math.round(discountedPrice)
          : basePrice;

      variant.stock = availableStock - item.qty;

      const lineTotalKes = unitPriceKes * item.qty;
      const sellerId = String(product.sellerId);

      const line: OrderLine = {
        productId: item.productId,
        variantId: item.variantId,
        sellerId,
        name: String(product.name ?? "Product"),
        image:
          typeof product.thumbnail === "string"
            ? product.thumbnail
            : "",
        size: String(variant.size ?? ""),
        colour: String(variant.colour ?? ""),
        unitPriceKes,
        qty: item.qty,
        lineTotalKes
      };

      subtotalKes += lineTotalKes;
      allLines.push(line);

      const sellerLines = bySeller.get(sellerId) ?? [];
      sellerLines.push(line);
      bySeller.set(sellerId, sellerLines);
    }

    const deliveryKes =
      deliveryFeePerSeller * bySeller.size;

    const totalKes = subtotalKes + deliveryKes;

    if (!Number.isSafeInteger(totalKes) || totalKes < 1) {
      throw new HttpError(
        400,
        "The order total is invalid."
      );
    }

    const now = FieldValue.serverTimestamp();

    const orderStatus =
      paymentMethod === "COD"
        ? "CONFIRMED"
        : "PENDING_PAYMENT";

    const paymentStatus =
      paymentMethod === "COD"
        ? "UNPAID"
        : "PENDING";

    // Create the main customer order.
    tx.set(orderRef, {
      customerId: uid,
      ...customer,
      deliveryLocation:
        fulfilment === "DELIVERY"
          ? deliveryLocation
          : null,
      fulfilment,
      paymentMethod,
      items: allLines,
      sellerIds: [...bySeller.keys()],
      subtotalKes,
      deliveryKes,
      totalKes,
      status: orderStatus,
      paymentStatus,
      createdAt: now,
      updatedAt: now
    });

    // Create one seller order per seller.
    for (const [sellerId, sellerLines] of bySeller) {
      const store = stores.get(sellerId)!;

      const sellerSubtotalKes = sellerLines.reduce(
        (sum, line) => sum + line.lineTotalKes,
        0
      );

      tx.set(
        db.doc(
          `${C.sellerOrders}/${orderRef.id}_${sellerId}`
        ),
        {
          orderId: orderRef.id,
          sellerId,
          customerId: uid,
          storeName: String(store.name ?? ""),
          pickupAddress: String(
            store.pickupAddress ?? store.address ?? ""
          ),
          customerName: customer.customerName,
          customerPhone: customer.phone,
          deliveryAddress: customer.deliveryAddress,
          county: customer.county,
          town: customer.town,
          deliveryInstructions: customer.deliveryInstructions,
          deliveryLocation:
            fulfilment === "DELIVERY"
              ? deliveryLocation
              : null,
          fulfilment,
          paymentMethod,
          items: sellerLines,
          subtotalKes: sellerSubtotalKes,
          deliveryKes: deliveryFeePerSeller,
          totalKes: sellerSubtotalKes + deliveryFeePerSeller,
          status: orderStatus,
          paymentStatus,
          createdAt: now,
          updatedAt: now
        }
      );
    }

    // Reserve stock by writing the updated variants.
    for (const [productId, variants] of variantState) {
      tx.update(
        db.doc(`${C.products}/${productId}`),
        {
          variants,
          updatedAt: now
        }
      );
    }

    // Create the pending payment record in the same transaction.
    if (paymentRef) {
      tx.set(paymentRef, {
        type: "ORDER",
        method: "MPESA",
        orderId: orderRef.id,
        customerId: uid,
        sellerIds: [...bySeller.keys()],
        amountKes: totalKes,
        phone: customer.phone,
        status: "INITIATED",
        createdAt: now,
        updatedAt: now
      });
    }

    return {
      totalKes,
      sellerIds: [...bySeller.keys()]
    };
  });

  // Send COD orders directly to the customer and sellers.
  if (paymentMethod === "COD") {
    await notify(
      uid,
      "Order placed",
      `Your order #${orderRef.id.slice(-8)} has been placed. Pay on delivery.`,
      `/account/orders/${orderRef.id}`
    );

    await notifyMany(
      result.sellerIds,
      "New order received",
      `A new COD order #${orderRef.id.slice(-8)} is waiting for processing.`,
      "/seller/orders"
    );

    return {
      orderId: orderRef.id,
      mpesa: false
    };
  }

  // Start the M-PESA prompt after the order and stock reservation exist.
  try {
    const stk = await stkPush({
      amount: result.totalKes,
      phone: customer.phone!,
      reference: `AVZ${orderRef.id.slice(-9)}`.toUpperCase(),
      description: "AVENZA order"
    });

    await paymentRef!.update({
      status: "PENDING",
      checkoutRequestId: stk.checkoutRequestId,
      merchantRequestId: stk.merchantRequestId,
      updatedAt: FieldValue.serverTimestamp()
    });

    await orderRef.update({
      checkoutRequestId: stk.checkoutRequestId,
      updatedAt: FieldValue.serverTimestamp()
    });

    return {
      orderId: orderRef.id,
      mpesa: true,
      checkoutRequestId: stk.checkoutRequestId
    };
  } catch (error) {
    // Mark the payment failed and release reserved stock.
    await paymentRef!.update({
      status: "FAILED",
      resultDesc:
        error instanceof Error
          ? error.message
          : "M-PESA prompt could not be started.",
      updatedAt: FieldValue.serverTimestamp()
    });

    await releaseUnpaidOrder(
      orderRef.id,
      "M-PESA prompt could not be started."
    );

    throw error instanceof HttpError
      ? error
      : new HttpError(
          502,
          "We could not send the M-PESA prompt. Your reserved stock has been released. Please try again."
        );
  }
});

