import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Product, ProductVariant, ProductImage } from "@/types";

const CATEGORIES = ["mens-fashion", "womens-fashion", "childrens-fashion", "teen-fashion", "shoes", "sneakers", "accessories", "sportswear"];

export default function SellerProductForm() {
  const { user } = useAuth();
  const { productId } = useParams();
  const nav = useNavigate();
  const editing = !!productId;

  const [form, setForm] = useState({
    name: "", description: "", brand: "", categoryId: CATEGORIES[0],
    priceKes: "", discountedPriceKes: "", condition: "NEW" as "NEW" | "USED"
  });
  const [images, setImages] = useState<ProductImage[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([
    { variantId: crypto.randomUUID(), size: "", colour: "", sku: "", stock: 0 }
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing || !user) return;
    (async () => {
      const snap = await getDoc(doc(db, "products", productId!));
      if (!snap.exists()) return;
      const p = snap.data() as Product;
      setForm({
        name: p.name, description: p.description, brand: p.brand, categoryId: p.categoryId,
        priceKes: String(p.priceKes), discountedPriceKes: p.discountedPriceKes ? String(p.discountedPriceKes) : "",
        condition: p.condition
      });
      setImages(p.images ?? []);
      setVariants(p.variants ?? []);
    })();
  }, [editing, productId, user]);

  async function onUpload(files: FileList | null) {
    if (!files || !user) return;
    setBusy(true);
    try {
      const uploaded: ProductImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const path = `products/${user.uid}/${crypto.randomUUID()}-${f.name}`;
        const r = ref(storage, path);
        await uploadBytes(r, f);
        const url = await getDownloadURL(r);
        uploaded.push({ url, path, order: images.length + uploaded.length });
      }
      setImages(prev => [...prev, ...uploaded]);
    } catch (e: any) {
      setError(e?.message ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent, status: "DRAFT" | "PENDING_APPROVAL") {
    e.preventDefault();
    if (!user) return;
    setBusy(true); setError(null);
    try {
      const payload = {
        sellerId: user.uid,
        storeId: user.uid,
        name: form.name,
        description: form.description,
        brand: form.brand,
        categoryId: form.categoryId,
        priceKes: Number(form.priceKes),
        discountedPriceKes: form.discountedPriceKes ? Number(form.discountedPriceKes) : null,
        images,
        variants: variants.filter(v => v.size && v.colour),
        condition: form.condition,
        status,
        updatedAt: serverTimestamp()
      };
      if (editing) {
        await updateDoc(doc(db, "products", productId!), payload);
      } else {
        await addDoc(collection(db, "products"), { ...payload, createdAt: serverTimestamp() });
      }
      nav("/seller/products");
    } catch (e: any) {
      setError(e?.message ?? "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value as any }));

  function updateVariant(id: string, patch: Partial<ProductVariant>) {
    setVariants(vs => vs.map(v => v.variantId === id ? { ...v, ...patch } : v));
  }

  return (
    <section className="max-w-2xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">{editing ? "Edit product" : "New product"}</h1>
      <form onSubmit={e => submit(e, "PENDING_APPROVAL")} className="space-y-4">
        <input required placeholder="Product name" value={form.name} onChange={set("name")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <textarea required placeholder="Description" value={form.description} onChange={set("description")} rows={3}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input placeholder="Brand" value={form.brand} onChange={set("brand")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <select value={form.categoryId} onChange={set("categoryId")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne">
          {CATEGORIES.map(c => <option key={c} value={c}>{c.replace("-", " ")}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-3">
          <input required type="number" min="0" placeholder="Price KES" value={form.priceKes} onChange={set("priceKes")}
            className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
          <input type="number" min="0" placeholder="Discounted price KES (optional)" value={form.discountedPriceKes} onChange={set("discountedPriceKes")}
            className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        </div>
        <select value={form.condition} onChange={set("condition")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne">
          <option value="NEW">New</option>
          <option value="USED">Used</option>
        </select>

        <div>
          <p className="text-sm text-stone mb-2">Images</p>
          <input type="file" accept="image/*" multiple onChange={e => onUpload(e.target.files)} disabled={busy} />
          <div className="grid grid-cols-4 gap-2 mt-3">
            {images.map((img, i) => (
              <div key={i} className="aspect-[3/4] bg-white overflow-hidden">
                <img src={img.url} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <p className="text-sm text-stone">Variants (size · colour · SKU · stock)</p>
            <button type="button" onClick={() => setVariants(vs => [...vs, { variantId: crypto.randomUUID(), size: "", colour: "", sku: "", stock: 0 }])}
              className="text-sm underline hover:text-champagne">+ Add variant</button>
          </div>
          <div className="space-y-2">
            {variants.map(v => (
              <div key={v.variantId} className="grid grid-cols-[1fr_1fr_1fr_80px_40px] gap-2">
                <input placeholder="Size" value={v.size} onChange={e => updateVariant(v.variantId, { size: e.target.value })}
                  className="border border-obsidian/15 bg-white px-2 py-2 text-sm outline-none focus:border-champagne" />
                <input placeholder="Colour" value={v.colour} onChange={e => updateVariant(v.variantId, { colour: e.target.value })}
                  className="border border-obsidian/15 bg-white px-2 py-2 text-sm outline-none focus:border-champagne" />
                <input placeholder="SKU" value={v.sku} onChange={e => updateVariant(v.variantId, { sku: e.target.value })}
                  className="border border-obsidian/15 bg-white px-2 py-2 text-sm outline-none focus:border-champagne" />
                <input type="number" min="0" placeholder="Stock" value={v.stock} onChange={e => updateVariant(v.variantId, { stock: Number(e.target.value) })}
                  className="border border-obsidian/15 bg-white px-2 py-2 text-sm outline-none focus:border-champagne" />
                <button type="button" onClick={() => setVariants(vs => vs.filter(x => x.variantId !== v.variantId))}
                  className="text-stone hover:text-red-600 text-sm">✕</button>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <button type="button" disabled={busy} onClick={e => submit(e as any, "DRAFT")}
            className="flex-1 border border-obsidian/20 py-3 text-sm tracking-wide hover:bg-ivory">
            Save draft
          </button>
          <button type="submit" disabled={busy}
            className="flex-1 bg-obsidian text-ivory py-3 text-sm tracking-wide hover:bg-champagne transition-colors disabled:opacity-60">
            {busy ? "Saving…" : "Submit for approval"}
          </button>
        </div>
      </form>
    </section>
  );
}
