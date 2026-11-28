import { db, FieldValue, Timestamp } from "../_lib/firebase-admin.js";
import { C } from "../_lib/collections.js";
import { audit, handler, HttpError, readBody, requireRole, str } from "../_lib/http.js";

/**
 * Admin-only: load or remove sample data so the shop doesn't look empty at launch.
 * Every sample document has isSample: true and a fixed id, so "remove" deletes exactly these.
 */
const STORE_ID = "avenza-sample-store";

const clothing = (colour: string) => ["S", "M", "L", "XL"].map((size) => ({ size, colour, stock: 15 }));
const shoes = (colour: string) => ["40", "41", "42", "43", "44"].map((size) => ({ size, colour, stock: 8 }));

const PRODUCTS = [
  { id: "sample-1", name: "Nike Hoodie", brand: "Nike", categoryId: "mens-fashion", priceKes: 2999, discountedPriceKes: null, image: "/brand/sample-hoodie-black.jpg", salesCount: 48, variants: clothing("Black") },
  { id: "sample-2", name: "Air Jordan 1", brand: "Nike", categoryId: "sneakers", priceKes: 12999, discountedPriceKes: null, image: "/brand/sample-hi-top-sneakers.jpg", salesCount: 44, variants: shoes("White/Navy") },
  { id: "sample-3", name: "Adidas Tracksuit", brand: "Adidas", categoryId: "sportswear", priceKes: 3499, discountedPriceKes: null, image: "/brand/sample-track-jacket.jpg", salesCount: 41, variants: clothing("Black") },
  { id: "sample-4", name: "Puma Sneakers", brand: "Puma", categoryId: "sneakers", priceKes: 6499, discountedPriceKes: null, image: "/brand/sample-low-sneakers.jpg", salesCount: 39, variants: shoes("Cream") },
  { id: "sample-5", name: "AVENZA Essential Hoodie", brand: "AVENZA", categoryId: "mens-fashion", priceKes: 2499, discountedPriceKes: null, image: "/brand/cat-mens.jpg", salesCount: 22, variants: clothing("Black") },
  { id: "sample-6", name: "Pink Summer Dress", brand: "AVENZA", categoryId: "womens-fashion", priceKes: 1899, discountedPriceKes: null, image: "/brand/cat-womens.jpg", salesCount: 18, variants: clothing("Pink") },
  { id: "sample-7", name: "Kids Smiley Hoodie", brand: "AVENZA Kids", categoryId: "childrens-fashion", priceKes: 1499, discountedPriceKes: null, image: "/brand/cat-kids.jpg", salesCount: 15, variants: ["4-5Y", "6-7Y", "8-9Y"].map((size) => ({ size, colour: "Yellow", stock: 10 })) },
  { id: "sample-8", name: "Classic High-Top Shoes", brand: "Nike", categoryId: "shoes", priceKes: 4999, discountedPriceKes: 3999, image: "/brand/cat-shoes.jpg", salesCount: 12, variants: shoes("Black/White") },
  { id: "sample-9", name: "Retro Low Sneakers", brand: "Nike", categoryId: "sneakers", priceKes: 5499, discountedPriceKes: 2749, image: "/brand/cat-sneakers.jpg", salesCount: 10, variants: shoes("Grey/White") },
  { id: "sample-10", name: "AVENZA Logo Cap", brand: "AVENZA", categoryId: "accessories", priceKes: 999, discountedPriceKes: null, image: "/brand/cat-accessories.jpg", salesCount: 8, variants: [{ size: "One size", colour: "Black", stock: 30 }] }
];

async function seed() {
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.set(db.doc(`${C.stores}/${STORE_ID}`), {
    storeId: STORE_ID, sellerId: STORE_ID, isSample: true,
    name: "AVENZA Official (Sample)", slug: "avenza-official-sample",
    description: "Sample store used to preview the shop. Remove it from Admin → Settings.",
    location: "Nairobi", pickupAddress: "Nairobi CBD", logoUrl: "", coverUrl: "",
    fulfilmentMethods: ["DELIVERY", "PICKUP"], suspended: false,
    subscriptionStatus: "ACTIVE", subscriptionExpiresAt: Timestamp.fromMillis(Date.now() + 365 * 86_400_000),
    subscriptionPlanName: "Sample", productLimit: 0, createdAt: now, updatedAt: now
  });
  PRODUCTS.forEach((p, i) => {
    batch.set(db.doc(`${C.products}/${p.id}`), {
      sellerId: STORE_ID, storeId: STORE_ID, isSample: true,
      name: p.name, brand: p.brand, categoryId: p.categoryId,
      description: `${p.name} — sample listing to preview AVENZA. Replace it with real products from your sellers.`,
      priceKes: p.priceKes, discountedPriceKes: p.discountedPriceKes,
      coverImage: p.image, thumbnail: p.image, imageCount: 1,
      variants: p.variants.map((v, n) => ({ variantId: `${p.id}-v${n + 1}`, sku: `${p.id.toUpperCase()}-${n + 1}`, ...v })),
      condition: "NEW", status: "PUBLISHED", salesCount: p.salesCount,
      // Stagger dates so "Newest" sorting looks natural.
      createdAt: Timestamp.fromMillis(Date.now() - i * 3_600_000), updatedAt: now, publishedAt: now
    });
    batch.set(db.doc(`${C.productImages}/${p.id}`), { sellerId: STORE_ID, isSample: true, images: [p.image], updatedAt: now });
  });
  await batch.commit();
  return PRODUCTS.length;
}

async function removeAll() {
  let removed = 0;
  for (const col of [C.products, C.productImages, C.stores]) {
    const snap = await db.collection(col).where("isSample", "==", true).get();
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = db.batch();
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    if (col === C.products) removed = snap.size;
  }
  return removed;
}

export default handler(async (req) => {
  const { uid } = await requireRole(req, "admin");
  const action = str(readBody(req).action, 20);
  if (action === "seed") {
    const count = await seed();
    await audit(uid, "sample.seed", "sampleData", STORE_ID, { count });
    return { ok: true, count };
  }
  if (action === "remove") {
    const count = await removeAll();
    await audit(uid, "sample.remove", "sampleData", STORE_ID, { count });
    return { ok: true, count };
  }
  throw new HttpError(400, "Unknown action.");
});
