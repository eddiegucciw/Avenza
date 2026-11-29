import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { collection, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { compressImage, LIMITS, sizeOf } from "@/lib/images";
import { useAuth } from "@/hooks/useAuth";
import { Product, ProductImages, ProductVariant } from "@/types";
import { C } from "@/lib/collections";
import { api } from "@/lib/api";

const CATEGORIES = ["mens-fashion", "womens-fashion", "childrens-fashion", "teen-fashion", "shoes", "sneakers", "accessories", "sportswear"];
const field = "w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne";
const small = "border border-obsidian/15 bg-white px-2 py-2 text-sm outline-none focus:border-champagne";

export default function SellerProductForm() {
  const { user } = useAuth();
  const { productId } = useParams();
  const nav = useNavigate();
  const editing = !!productId;

  const [form, setForm] = useState({
    name: "", description: "", brand: "", categoryId: CATEGORIES[0],
    priceKes: "", discountedPriceKes: "", condition: "NEW" as "NEW" | "USED"
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([
    { variantId: crypto.randomUUID(), size: "", colour: "", sku: "", stock: 0 }
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing || !user) return;
    (async () => {
      try {
        const [snap, imgs] = await Promise.all([
          getDoc(doc(db, C.products, productId!)),
          getDoc(doc(db, C.productImages, productId!))
        ]);
        if (!snap.exists()) return;
        const p = snap.data() as Product;
        setForm({
          name: p.name, description: p.description, brand: p.brand, categoryId: p.categoryId,
          priceKes: String(p.priceKes), discountedPriceKes: p.discountedPriceKes ? String(p.discountedPriceKes) : "",
          condition: p.condition
        });
        setPhotos(imgs.exists() ? (imgs.data() as ProductImages).images ?? [] : p.coverImage ? [p.coverImage] : []);
        setVariants(p.variants ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load this product.");
      }
    })();
  }, [editing, productId, user]);

  const used = photos.reduce((n, p) => n + sizeOf(p), 0);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null);
    try {
      const next = [...photos];
      for (const f of Array.from(files)) {
        if (next.length >= LIMITS.maxGalleryPhotos) { setError(`You can add up to ${LIMITS.maxGalleryPhotos} photos.`); break; }
        const img = await compressImage(f, LIMITS.gallery);
        if (next.reduce((n, p) => n + sizeOf(p), 0) + sizeOf(img) > LIMITS.galleryDocBudget) {
          setError("These photos are too large to store together. Remove one and try again.");
          break;
        }
        next.push(img);
      }
      setPhotos(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add that photo.");
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(i: number, dir: -1 | 1) {
    setPhotos((ps) => {
      const j = i + dir;
      if (j < 0 || j >= ps.length) return ps;
      const out = [...ps];
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  }

  async function submit(e: React.FormEvent | React.MouseEvent, action: "DRAFT" | "PUBLISH" | "ARCHIVED") {
    e.preventDefault();
    if (!user) return;
    setError(null);
    const price = Number(form.priceKes);
    const discount = form.discountedPriceKes ? Number(form.discountedPriceKes) : null;
    const cleanVariants = variants
      .filter((v) => v.size.trim() && v.colour.trim())
      .map((v) => ({ ...v, size: v.size.trim(), colour: v.colour.trim(), sku: v.sku.trim(), stock: Math.max(0, Math.floor(Number(v.stock) || 0)) }));
    if (action === "PUBLISH") {
      if (!form.name.trim() || !form.description.trim()) { setError("Add a name and description."); return; }
      if (!Number.isFinite(price) || price < 1) { setError("Enter a price of at least KES 1."); return; }
      if (discount !== null && (discount < 1 || discount >= price)) { setError("The discounted price must be lower than the price."); return; }
      if (photos.length === 0) { setError("Add at least one photo."); return; }
      if (cleanVariants.length === 0) { setError("Add at least one size & colour with stock."); return; }
    }
    if (action === "ARCHIVED" && !confirm("Archive this product? It will be hidden from the shop.")) return;

    setBusy(true);
    try {
      // The first photo becomes the card image and a tiny thumbnail for carts and orders.
      const [coverImage, thumbnail] = photos.length
        ? await Promise.all([compressImage(photos[0], LIMITS.cover), compressImage(photos[0], LIMITS.thumb)])
        : ["", ""];

      const productRef = editing ? doc(db, C.products, productId!) : doc(collection(db, C.products));
      const payload = {
        sellerId: user.uid,
        storeId: user.uid,
        name: form.name,
        description: form.description,
        brand: form.brand,
        categoryId: form.categoryId,
        priceKes: Number.isFinite(price) ? price : 0,
        discountedPriceKes: discount,
        coverImage,
        thumbnail,
        imageCount: photos.length,
        variants: cleanVariants,
        condition: form.condition,
        // Publishing = save as a draft, then the server checks the plan and puts it live.
        status: action === "ARCHIVED" ? "ARCHIVED" : "DRAFT",
        updatedAt: serverTimestamp()
      };

      const batch = writeBatch(db);
      if (editing) batch.update(productRef, payload);
      else batch.set(productRef, { ...payload, salesCount: 0, createdAt: serverTimestamp() });
      batch.set(doc(db, C.productImages, productRef.id), { sellerId: user.uid, images: photos, updatedAt: serverTimestamp() });
      await batch.commit();
      if (action === "PUBLISH") {
        try {
          await api("seller/publish", { productId: productRef.id });
        } catch (err) {
          setError(err instanceof Error ? err.message : "Saved as a draft, but it couldn't be published.");
          if (!editing) nav(`/seller/products/${productRef.id}`, { replace: true });
          return;
        }
      }
      nav("/seller/products");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function updateVariant(id: string, patch: Partial<ProductVariant>) {
    setVariants((vs) => vs.map((v) => (v.variantId === id ? { ...v, ...patch } : v)));
  }

  return (
    <section className="max-w-2xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-2">{editing ? "Edit product" : "New product"}</h1>
      <p className="text-sm text-stone mb-8">
        Tap Publish and your product goes live in the shop straight away. Publishing needs an active plan;
        editing a live product takes it offline until you publish again.
      </p>
      <form onSubmit={(e) => submit(e, "PUBLISH")} className="space-y-4">
        <input required placeholder="Product name" value={form.name} onChange={set("name")} className={field} />
        <textarea required placeholder="Description" value={form.description} onChange={set("description")} rows={3} className={field} />
        <input placeholder="Brand" value={form.brand} onChange={set("brand")} className={field} />
        <select value={form.categoryId} onChange={set("categoryId")} className={field}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c.replaceAll("-", " ")}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-3">
          <input required type="number" min="0" placeholder="Price KES" value={form.priceKes} onChange={set("priceKes")} className={field} />
          <input type="number" min="0" placeholder="Discounted price KES (optional)" value={form.discountedPriceKes} onChange={set("discountedPriceKes")} className={field} />
        </div>
        <select value={form.condition} onChange={set("condition")} className={field}>
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </select>

        <div>
          <div className="flex justify-between items-baseline mb-2">
            <p className="text-sm text-stone">Photos ({photos.length}/{LIMITS.maxGalleryPhotos}) — the first is the cover</p>
            <p className="text-xs text-stone">{Math.round(used / 1000)} / {Math.round(LIMITS.galleryDocBudget / 1000)} KB</p>
          </div>
          <input type="file" accept="image/*" multiple disabled={busy || photos.length >= LIMITS.maxGalleryPhotos}
            onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
          <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mt-3">
            {photos.map((src, i) => (
              <div key={i} className="relative aspect-[3/4] bg-white overflow-hidden group">
                <img src={src} alt="" className="w-full h-full object-cover" />
                {i === 0 && <span className="absolute top-1 left-1 bg-gold text-ink font-semibold rounded-full text-[10px] px-1.5 py-0.5">COVER</span>}
                <div className="absolute bottom-0 inset-x-0 flex justify-between bg-white/90 text-xs">
                  <button type="button" onClick={() => movePhoto(i, -1)} className="px-2 py-1" aria-label="Move left">←</button>
                  <button type="button" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} className="px-2 py-1 text-red-400">Remove</button>
                  <button type="button" onClick={() => movePhoto(i, 1)} className="px-2 py-1" aria-label="Move right">→</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <p className="text-sm text-stone">Variants (size · colour · SKU · stock)</p>
            <button type="button" onClick={() => setVariants((vs) => [...vs, { variantId: crypto.randomUUID(), size: "", colour: "", sku: "", stock: 0 }])}
              className="text-sm underline hover:text-champagne">+ Add variant</button>
          </div>
          <div className="space-y-2">
            {variants.map((v) => (
              <div key={v.variantId} className="grid grid-cols-[1fr_1fr_1fr_80px_40px] gap-2">
                <input placeholder="Size" value={v.size} onChange={(e) => updateVariant(v.variantId, { size: e.target.value })} className={small} />
                <input placeholder="Colour" value={v.colour} onChange={(e) => updateVariant(v.variantId, { colour: e.target.value })} className={small} />
                <input placeholder="SKU" value={v.sku} onChange={(e) => updateVariant(v.variantId, { sku: e.target.value })} className={small} />
                <input type="number" min="0" placeholder="Stock" value={v.stock} onChange={(e) => updateVariant(v.variantId, { stock: Number(e.target.value) })} className={small} />
                <button type="button" onClick={() => setVariants((vs) => vs.filter((x) => x.variantId !== v.variantId))}
                  className="text-stone hover:text-red-400 text-sm">✕</button>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex gap-3">
          {editing && (
            <button type="button" disabled={busy} onClick={(e) => submit(e, "ARCHIVED")}
              className="border border-red-400/40 text-red-400 px-4 py-3 text-sm hover:border-red-500">
              Archive
            </button>
          )}
          <button type="button" disabled={busy} onClick={(e) => submit(e, "DRAFT")}
            className="flex-1 border border-obsidian/20 rounded-full py-3 text-sm tracking-wide hover:bg-ivory">
            Save draft
          </button>
          <button type="submit" disabled={busy}
            className="flex-1 bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60">
            {busy ? "Saving…" : "Publish"}
          </button>
        </div>
      </form>
    </section>
  );
}
