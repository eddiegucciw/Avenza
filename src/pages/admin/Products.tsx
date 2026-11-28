import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { Product } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";

export default function AdminProducts() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const products = useQuery({
    queryKey: ["admin-pending-products"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, C.products), where("status", "==", "PENDING_APPROVAL")));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });

  async function act(id: string, action: "approve" | "reject") {
    let reason = "";
    if (action === "reject") {
      const r = prompt("Why is this listing rejected? (shown to the seller)");
      if (r === null) return;
      reason = r;
    }
    setBusy(id); setError(null);
    try {
      await api("admin/products", { productId: id, action, reason });
      await products.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Products awaiting approval</h1>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
      {products.isLoading ? <p className="text-stone">Loading…</p> : !products.data?.length ? (
        <EmptyState title="Nothing to review" description="New and edited listings from sellers appear here." />
      ) : (
        <div className="space-y-4">
          {products.data.map((p) => (
            <div key={p.id} className="border border-obsidian/10 p-6 bg-white flex flex-col md:flex-row gap-6">
              <div className="shrink-0">
                {p.coverImage && <img src={p.coverImage} alt="" className="w-32 h-44 object-cover bg-ivory" />}
                <a href={`/product/${p.id}`} target="_blank" rel="noreferrer" className="block text-xs text-stone underline mt-1">
                  View all {p.imageCount ?? 1} photos
                </a>
              </div>
              <div className="flex-1 text-sm">
                <p className="font-display text-2xl">{p.name}</p>
                <p className="text-stone">{p.brand || "No brand"} · {p.categoryId} · {p.condition}</p>
                <p className="mt-1">
                  {kes(p.discountedPriceKes ?? p.priceKes)}
                  {p.discountedPriceKes ? <span className="text-stone line-through ml-2">{kes(p.priceKes)}</span> : null}
                </p>
                <p className="mt-3">{p.description}</p>
                <p className="mt-2 text-stone">
                  {p.variants?.map((v) => `${v.size}/${v.colour}: ${v.stock}`).join(" · ")}
                </p>
              </div>
              <div className="flex md:flex-col gap-2">
                <button disabled={busy === p.id} onClick={() => act(p.id, "approve")}
                  className="text-sm px-4 py-2 bg-gold text-ink font-semibold rounded-full hover:bg-gold-light disabled:opacity-50">Approve</button>
                <button disabled={busy === p.id} onClick={() => act(p.id, "reject")}
                  className="text-sm px-4 py-2 border border-obsidian/20 hover:border-red-500 disabled:opacity-50">Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
