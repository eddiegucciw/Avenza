import { useQuery } from "@tanstack/react-query";
import { doc, getDoc } from "firebase/firestore";
import { useParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { Product, ProductImages, ProductVariant } from "@/types";
import { useCartStore } from "@/features/cart/cart-store";
import { kes } from "@/lib/utils";

export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>();
  const nav = useNavigate();
  const add = useCartStore(s => s.add);
  const [variant, setVariant] = useState<ProductVariant | null>(null);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", productId],
    enabled: !!productId,
    queryFn: async () => {
      const snap = await getDoc(doc(db, "products", productId!));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Product & { id: string };
    }
  });

  const { data: gallery } = useQuery({
    queryKey: ["productImages", productId],
    enabled: !!product,
    queryFn: async () => {
      const snap = await getDoc(doc(db, "productImages", productId!));
      return snap.exists() ? (snap.data() as ProductImages).images ?? [] : [];
    }
  });

  useEffect(() => {
    if (product && product.variants.length > 0) setVariant(product.variants.find(v => v.stock > 0) ?? product.variants[0]);
  }, [product]);

  if (isLoading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!product) return <div className="p-20 text-center text-stone">Product not found.</div>;

  const price = product.discountedPriceKes ?? product.priceKes;
  const images = gallery?.length ? gallery : product.coverImage ? [product.coverImage] : [];
  const inStock = (variant?.stock ?? 0) > 0;

  function addToCart() {
    if (!variant || !inStock) return;
    add({
      productId: product!.id,
      variantId: variant.variantId,
      sellerId: product!.sellerId,
      name: product!.name,
      image: product!.thumbnail ?? "",
      size: variant.size,
      colour: variant.colour,
      unitPriceKes: price,
      qty
    });
    nav("/cart");
  }

  return (
    <section className="max-w-container mx-auto px-6 py-12 grid md:grid-cols-2 gap-12">
      <div>
        <div className="aspect-[3/4] bg-white overflow-hidden mb-3">
          {images[activeImage] ? (
            <img src={images[activeImage]} alt={product.name} className="w-full h-full object-cover" />
          ) : <div className="w-full h-full bg-obsidian/5" />}
        </div>
        <div className="flex gap-2">
          {images.length > 1 && images.map((img, i) => (
            <button key={i} onClick={() => setActiveImage(i)}
              className={`w-16 h-20 bg-white overflow-hidden border ${i === activeImage ? "border-champagne" : "border-transparent"}`}>
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs tracking-[0.2em] text-stone mb-2">{product.brand || product.condition}</p>
        <h1 className="font-display text-4xl mb-3">{product.name}</h1>
        <p className="text-2xl mb-6">{kes(price)}</p>

        {product.variants.length > 0 && (
          <div className="mb-6">
            <p className="text-sm text-stone mb-2">Select size & colour</p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map(v => (
                <button key={v.variantId}
                  onClick={() => setVariant(v)}
                  disabled={v.stock <= 0}
                  className={`px-3 py-2 text-sm border transition-colors disabled:opacity-40 ${
                    variant?.variantId === v.variantId
                      ? "border-champagne bg-champagne text-white"
                      : "border-obsidian/15 hover:border-champagne"
                  }`}>
                  {v.size} · {v.colour} {v.stock <= 0 ? "(out)" : `(${v.stock})`}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 mb-6">
          <label className="text-sm text-stone">Qty</label>
          <input type="number" min="1" value={qty} max={variant?.stock ?? 1} onChange={e => setQty(Math.min(Math.max(1, Number(e.target.value) || 1), Math.max(1, variant?.stock ?? 1)))}
            className="border border-obsidian/15 bg-white px-3 py-2 w-20 outline-none focus:border-champagne" />
        </div>

        <button onClick={addToCart} disabled={!inStock}
          className="w-full bg-obsidian text-ivory py-3 text-sm tracking-wide hover:bg-champagne transition-colors disabled:opacity-50">
          {inStock ? "Add to cart" : "Out of stock"}
        </button>

        <div className="mt-10 text-sm text-stone leading-relaxed">
          <p className="text-obsidian font-medium mb-2">Description</p>
          {product.description}
        </div>
      </div>
    </section>
  );
}
