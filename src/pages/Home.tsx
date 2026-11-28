import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, limit, getDocs } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "@/lib/firebase";
import { EmptyState } from "@/components/EmptyState";
import { ProductCard } from "@/components/ProductCard";
import { Product } from "@/types";

const CATEGORIES = [
  { slug: "mens-fashion", label: "Men" },
  { slug: "womens-fashion", label: "Women" },
  { slug: "childrens-fashion", label: "Children" },
  { slug: "teen-fashion", label: "Teen" },
  { slug: "shoes", label: "Shoes" },
  { slug: "sneakers", label: "Sneakers" },
  { slug: "accessories", label: "Accessories" },
  { slug: "sportswear", label: "Sportswear" }
];

function useNewArrivals() {
  return useQuery({
    queryKey: ["home", "new"],
    queryFn: async () => {
      const q = query(
        collection(db, "products"),
        where("status", "==", "PUBLISHED"),
        orderBy("createdAt", "desc"),
        limit(8)
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });
}

export default function Home() {
  const { data: products = [], isLoading } = useNewArrivals();

  return (
    <>
      <section className="max-w-container mx-auto px-6 py-20 md:py-28">
        <p className="text-xs tracking-[0.3em] text-champagne mb-4">NEW SEASON</p>
        <h1 className="font-display text-5xl md:text-7xl leading-[1.05] max-w-3xl">
          Style without boundaries.
        </h1>
        <p className="text-stone mt-6 max-w-xl">
          Kenya's premium fashion marketplace. Discover independent designers and global labels.
        </p>
        <Link to="/shop" className="inline-block mt-10 bg-obsidian text-ivory px-8 py-3 text-sm tracking-wide hover:bg-champagne transition-colors">
          Shop the collection
        </Link>
      </section>

      <section className="max-w-container mx-auto px-6 pb-20">
        <h2 className="font-display text-3xl mb-8">Shop by category</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} to={`/shop/${c.slug}`}
              className="aspect-[4/5] border border-obsidian/10 bg-white grid place-items-center hover:border-champagne transition-colors">
              <span className="text-sm tracking-wide">{c.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="max-w-container mx-auto px-6 pb-24">
        <h2 className="font-display text-3xl mb-8">New arrivals</h2>
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-obsidian/5 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="No products yet"
            description="The marketplace is launching soon. Sellers can apply to open the first store."
            action={<Link to="/seller-registration" className="underline hover:text-champagne">Become a seller</Link>}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </>
  );
}
