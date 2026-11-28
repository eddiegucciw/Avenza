import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, getDocs } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Product } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";

export default function SellerProducts() {
  const { user } = useAuth();
  const { data: products = [], isLoading } = useQuery({
    queryKey: ["seller-products", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      const q = query(
        collection(db, C.products),
        where("sellerId", "==", user!.uid),
        orderBy("createdAt", "desc")
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <div className="flex justify-between items-center mb-10">
        <h1 className="font-display text-4xl">Products</h1>
        <Link to="/seller/products/new" className="bg-gold text-ink font-semibold rounded-full px-6 py-3 text-sm tracking-wide hover:bg-gold-light transition-colors">
          + Add product
        </Link>
      </div>
      {isLoading ? <p className="text-stone">Loading…</p> : products.length === 0 ? (
        <EmptyState title="No products yet" description="Create your first product to start selling."
          action={<Link to="/seller/products/new" className="underline hover:text-champagne">Add product</Link>} />
      ) : (
        <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {products.map(p => (
            <Link key={p.id} to={`/seller/products/${p.id}`}
              className="grid grid-cols-[80px_1fr_auto] gap-4 py-4 hover:bg-ivory items-center">
              <div className="w-20 h-24 bg-white overflow-hidden">
                {p.thumbnail && <img src={p.thumbnail} alt="" className="w-full h-full object-cover" />}
              </div>
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-stone">{p.status} · {kes(p.discountedPriceKes ?? p.priceKes)}</p>
              </div>
              <span className="text-sm text-stone">Edit →</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
