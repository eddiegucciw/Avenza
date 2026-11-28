import { Link, useNavigate } from "react-router-dom";
import { Heart, ShoppingCart } from "lucide-react";
import { Product } from "@/types";
import { kes } from "@/lib/utils";
import { useCartStore } from "@/features/cart/cart-store";
import { useWishlist } from "@/hooks/useWishlist";

/** White product card from the design: photo, wishlist heart, name, price and a gold cart button. */
export function ProductCard({ product, wishlist }: {
  product: Product & { id: string };
  wishlist?: ReturnType<typeof useWishlist>;
}) {
  const nav = useNavigate();
  const add = useCartStore((s) => s.add);
  const price = product.discountedPriceKes ?? product.priceKes;
  const inStock = (product.variants ?? []).filter((v) => v.stock > 0);
  const liked = wishlist?.has(product.id) ?? false;

  async function heart(e: React.MouseEvent) {
    e.preventDefault();
    if (!wishlist) return;
    if (!wishlist.signedIn) { nav("/login"); return; }
    await wishlist.toggle(product.id);
  }

  function quickAdd(e: React.MouseEvent) {
    e.preventDefault();
    // One option in stock: add straight away. Otherwise let the shopper pick size/colour.
    if (inStock.length !== 1) { nav(`/product/${product.id}`); return; }
    const v = inStock[0];
    add({
      productId: product.id, variantId: v.variantId, sellerId: product.sellerId, name: product.name,
      image: product.thumbnail ?? "", size: v.size, colour: v.colour, unitPriceKes: price, qty: 1
    });
  }

  return (
    <Link to={`/product/${product.id}`} className="group block rounded-2xl bg-paper text-ink overflow-hidden shadow-card">
      <div className="relative aspect-square bg-[#F3F3F3] overflow-hidden">
        {product.coverImage ? (
          <img src={product.coverImage} alt={product.name} loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        ) : <div className="w-full h-full" />}
        {wishlist && (
          <button onClick={heart} aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
            className="absolute top-2 right-2 h-9 w-9 grid place-items-center rounded-full bg-paper/95 shadow">
            <Heart className={`w-5 h-5 ${liked ? "fill-red-500 text-red-500" : "text-ink"}`} strokeWidth={1.8} />
          </button>
        )}
      </div>
      <div className="px-3 pt-2.5 pb-3">
        <p className="text-[0.82rem] text-ink/80 truncate">{product.name}</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-[1.05rem] font-bold whitespace-nowrap">{kes(price)}</p>
            {product.discountedPriceKes ? <p className="text-[0.7rem] text-ink/50 line-through">{kes(product.priceKes)}</p> : null}
          </div>
          <button onClick={quickAdd} disabled={inStock.length === 0} aria-label="Add to cart"
            className="h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-gold text-ink hover:bg-gold-light disabled:opacity-40">
            <ShoppingCart className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </Link>
  );
}
