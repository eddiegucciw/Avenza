import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useParams } from "react-router-dom";
import { MapPin, Store as StoreIcon, Truck } from "lucide-react";
import { db } from "@/lib/firebase";
import { Product } from "@/types";
import { C } from "@/lib/collections";
import { useStore, useStoreRatings } from "@/hooks/useStore";
import { useWishlist } from "@/hooks/useWishlist";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";
import { Stars } from "@/components/Stars";

const METHOD: Record<string, string> = { DELIVERY: "Delivery", PICKUP: "Pickup", SELLER_DELIVERY: "Seller delivers" };

/** Public store page: details, rating, reviews and all of the store's live products. */
export default function StorePage() {
  const { storeId } = useParams<{ storeId: string }>();
  const store = useStore(storeId);
  const ratings = useStoreRatings(storeId);
  const wishlist = useWishlist();

  const products = useQuery({
    queryKey: ["storeProducts", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      // Two equality filters only, so no extra Firestore index is needed; newest first on the device.
      const snap = await getDocs(query(collection(db, C.products), where("sellerId", "==", storeId), where("status", "==", "PUBLISHED")));
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Product & { id: string })
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    }
  });

  if (store.isLoading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!store.data) return <div className="p-20 text-center text-stone">Store not found.</div>;
  const s = store.data;
  const r = ratings.data;

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-4 md:py-10">
      <div className="relative rounded-3xl overflow-hidden bg-white border border-obsidian/10 mb-6">
        {s.coverUrl ? <img src={s.coverUrl} alt="" className="h-36 md:h-52 w-full object-cover" /> : <div className="h-24 bg-surface-2" />}
        <div className="p-5 flex gap-4 items-start">
          <div className="-mt-14 shrink-0 w-20 h-20 rounded-2xl overflow-hidden border-4 border-white bg-surface-2 grid place-items-center">
            {s.logoUrl ? <img src={s.logoUrl} alt="" className="w-full h-full object-cover" /> : <StoreIcon className="w-8 h-8 text-gold" />}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl md:text-3xl truncate">{s.name}</h1>
            <p className="flex items-center gap-2 text-sm mt-1">
              <Stars value={r?.average ?? 0} />
              <span className="text-stone">{r?.count ? `${r.average.toFixed(1)} · ${r.count} rating${r.count > 1 ? "s" : ""}` : "No ratings yet"}</span>
            </p>
          </div>
        </div>
        <div className="px-5 pb-5 text-sm space-y-2">
          {s.description && <p>{s.description}</p>}
          {s.location && <p className="flex items-center gap-2 text-stone"><MapPin className="w-4 h-4 text-gold" /> {s.location}</p>}
          {s.fulfilmentMethods?.length ? (
            <p className="flex items-center gap-2 text-stone"><Truck className="w-4 h-4 text-gold" /> {s.fulfilmentMethods.map((m) => METHOD[m] ?? m).join(" · ")}</p>
          ) : null}
        </div>
      </div>

      <h2 className="font-display text-2xl mb-4">Products from {s.name}</h2>
      {products.isLoading ? <p className="text-stone">Loading…</p> : !products.data?.length ? (
        <EmptyState title="No products yet" description="This store hasn't listed anything yet. Check back soon." />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 mb-10">
          {products.data.map((p) => <ProductCard key={p.id} product={p} wishlist={wishlist} />)}
        </div>
      )}

      <h2 className="font-display text-2xl mb-4">Reviews</h2>
      {!r?.list.length ? (
        <p className="text-sm text-stone">No reviews yet. Customers can rate this store after their order is delivered.</p>
      ) : (
        <div className="space-y-3">
          {r.list.map((x) => (
            <div key={x.id} className="rounded-2xl border border-obsidian/10 bg-white p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{x.userName || "Customer"}</span>
                <Stars value={x.stars} />
              </div>
              {x.comment && <p className="mt-2 text-stone">{x.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
