import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { useWishlist } from "@/hooks/useWishlist";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";
import { Product } from "@/types";

export default function Wishlist() {
  const wishlist = useWishlist();
  const ids = [...wishlist.ids].sort();

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["wishlist-products", ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, C.products, id)).catch(() => null)));
      return snaps
        .filter((s) => s?.exists() && s.get("status") === "PUBLISHED")
        .map((s) => ({ id: s!.id, ...s!.data() })) as (Product & { id: string })[];
    }
  });

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6">
      <h1 className="font-display text-3xl mb-5">Wishlist</h1>
      {!wishlist.signedIn ? (
        <EmptyState title="Save your favourites" description="Sign in to keep a wishlist across your phone and computer."
          action={<Link to="/login" className="btn-gold">Sign in</Link>} />
      ) : ids.length === 0 ? (
        <EmptyState title="Your wishlist is empty" description="Tap the heart on any product to save it here."
          action={<Link to="/shop" className="btn-gold">Start shopping</Link>} />
      ) : isLoading ? (
        <p className="text-stone">Loading…</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {products.map((p) => <ProductCard key={p.id} product={p} wishlist={wishlist} />)}
        </div>
      )}
    </section>
  );
}
