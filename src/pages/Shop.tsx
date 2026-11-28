import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, getDocs } from "firebase/firestore";
import { useParams, useSearchParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import { Product } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";

const SORTS = [
  { id: "new", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" }
];

export default function Shop() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const [sort, setSort] = useState("new");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["shop", category ?? "all"],
    queryFn: async () => {
      const clauses: any[] = [where("status", "==", "PUBLISHED")];
      if (category) clauses.push(where("categoryId", "==", category));
      const q = query(collection(db, "products"), ...clauses, orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });

  const filtered = useMemo(() => {
    let out = [...products];
    const q = search.trim().toLowerCase();
    if (q) out = out.filter(p => `${p.name} ${p.brand} ${p.description} ${p.categoryId}`.toLowerCase().includes(q));
    if (minPrice) out = out.filter(p => (p.discountedPriceKes ?? p.priceKes) >= Number(minPrice));
    if (maxPrice) out = out.filter(p => (p.discountedPriceKes ?? p.priceKes) <= Number(maxPrice));
    if (sort === "price-asc") out.sort((a, b) => (a.discountedPriceKes ?? a.priceKes) - (b.discountedPriceKes ?? b.priceKes));
    if (sort === "price-desc") out.sort((a, b) => (b.discountedPriceKes ?? b.priceKes) - (a.discountedPriceKes ?? a.priceKes));
    return out;
  }, [products, minPrice, maxPrice, sort, search]);

  return (
    <section className="max-w-container mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
        <h1 className="font-display text-4xl capitalize">{category?.replaceAll("-", " ") ?? (search ? `Results for “${search}”` : "All products")}</h1>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="text-sm">
            <span className="block text-stone mb-1">Search</span>
            <input value={search} placeholder="Name, brand…"
              onChange={e => { const v = e.target.value; setParams(v ? { q: v } : {}, { replace: true }); }}
              className="border border-obsidian/15 bg-white px-3 py-2 w-44 outline-none focus:border-champagne" />
          </label>
          <label className="text-sm">
            <span className="block text-stone mb-1">Min KES</span>
            <input value={minPrice} onChange={e => setMinPrice(e.target.value)} type="number" min="0"
              className="border border-obsidian/15 bg-white px-3 py-2 w-28 outline-none focus:border-champagne" />
          </label>
          <label className="text-sm">
            <span className="block text-stone mb-1">Max KES</span>
            <input value={maxPrice} onChange={e => setMaxPrice(e.target.value)} type="number" min="0"
              className="border border-obsidian/15 bg-white px-3 py-2 w-28 outline-none focus:border-champagne" />
          </label>
          <label className="text-sm">
            <span className="block text-stone mb-1">Sort</span>
            <select value={sort} onChange={e => setSort(e.target.value)}
              className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne">
              {SORTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] bg-obsidian/5 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No products found" description="Try removing filters, or check back soon." />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {filtered.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </section>
  );
}
