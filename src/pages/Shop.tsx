import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  collection, getDocs, limit, orderBy, query, QueryConstraint, QueryDocumentSnapshot, startAfter, where
} from "firebase/firestore";
import { SlidersHorizontal, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { Product } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";
import { useWishlist } from "@/hooks/useWishlist";

const PAGE = 24;
const SORTS = [
  { id: "new", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "popular", label: "Most popular" }
];
const field = "w-full rounded-xl border border-obsidian/15 bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-gold";
const priceOf = (p: Product) => p.discountedPriceKes ?? p.priceKes;

export default function Shop() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const wishlist = useWishlist();

  const [products, setProducts] = useState<(Product & { id: string })[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showFilters, setShowFilters] = useState(params.get("filters") === "open");
  const [sort, setSort] = useState("new");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [brand, setBrand] = useState("");

  useEffect(() => { if (params.get("filters") === "open") setShowFilters(true); }, [params]);

  async function load(after: QueryDocumentSnapshot | null) {
    setLoading(true); setError(null);
    try {
      const clauses: QueryConstraint[] = [where("status", "==", "PUBLISHED")];
      if (category) clauses.push(where("categoryId", "==", category));
      clauses.push(orderBy("createdAt", "desc"), limit(PAGE));
      if (after) clauses.push(startAfter(after));
      const snap = await getDocs(query(collection(db, C.products), ...clauses));
      const page = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
      setProducts((prev) => (after ? [...prev, ...page] : page));
      setCursor(snap.docs[snap.docs.length - 1] ?? null);
      setHasMore(snap.docs.length === PAGE);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { setProducts([]); setCursor(null); load(null); }, [category]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = useMemo(() => {
    const sizes = new Set<string>(), colours = new Set<string>(), brands = new Set<string>();
    products.forEach((p) => {
      p.variants?.forEach((v) => { if (v.stock > 0) { sizes.add(v.size); colours.add(v.colour); } });
      if (p.brand) brands.add(p.brand);
    });
    return { sizes: [...sizes].sort(), colours: [...colours].sort(), brands: [...brands].sort() };
  }, [products]);

  const filtered = useMemo(() => {
    let out = [...products];
    const q = search.trim().toLowerCase();
    if (q) out = out.filter((p) => `${p.name} ${p.brand} ${p.description} ${categoryLabel(p.categoryId)}`.toLowerCase().includes(q));
    if (minPrice) out = out.filter((p) => priceOf(p) >= Number(minPrice));
    if (maxPrice) out = out.filter((p) => priceOf(p) <= Number(maxPrice));
    if (brand) out = out.filter((p) => p.brand === brand);
    if (size || colour) out = out.filter((p) => p.variants?.some((v) => v.stock > 0 && (!size || v.size === size) && (!colour || v.colour === colour)));
    if (sort === "price-asc") out.sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === "price-desc") out.sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === "popular") out.sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0));
    return out;
  }, [products, search, minPrice, maxPrice, brand, size, colour, sort]);

  const activeFilters = [minPrice, maxPrice, size, colour, brand].filter(Boolean).length;
  const clear = () => { setMinPrice(""); setMaxPrice(""); setSize(""); setColour(""); setBrand(""); setSort("new"); };
  const title = search ? `Results for “${search}”` : categoryLabel(category);

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-5">
      <div className="-mx-4 px-4 mb-4 flex gap-2 overflow-x-auto no-scrollbar">
        <Link to={`/shop${search ? `?q=${encodeURIComponent(search)}` : ""}`}
          className={`shrink-0 rounded-full px-4 py-2 text-sm border ${!category ? "bg-gold text-ink border-gold font-semibold" : "border-obsidian/15"}`}>All</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.slug} to={`/shop/${c.slug}${search ? `?q=${encodeURIComponent(search)}` : ""}`}
            className={`shrink-0 rounded-full px-4 py-2 text-sm border ${category === c.slug ? "bg-gold text-ink border-gold font-semibold" : "border-obsidian/15"}`}>
            {c.label}
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="font-display text-2xl md:text-3xl capitalize truncate">{title}</h1>
        <button onClick={() => setShowFilters((s) => !s)} className="btn-ghost shrink-0">
          <SlidersHorizontal className="w-4 h-4" /> Filters{activeFilters ? ` (${activeFilters})` : ""}
        </button>
      </div>

      {showFilters && (
        <div className="mb-5 rounded-2xl border border-obsidian/10 bg-white p-4">
          <div className="flex justify-between items-center mb-3">
            <p className="font-medium">Filter & sort</p>
            <button onClick={() => { setShowFilters(false); if (params.get("filters")) { params.delete("filters"); setParams(params, { replace: true }); } }} aria-label="Close filters">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <select value={sort} onChange={(e) => setSort(e.target.value)} className={field}>
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} type="number" min="0" placeholder="Min KSh" className={field} />
            <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} type="number" min="0" placeholder="Max KSh" className={field} />
            <select value={size} onChange={(e) => setSize(e.target.value)} className={field}>
              <option value="">Any size</option>
              {options.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={colour} onChange={(e) => setColour(e.target.value)} className={field}>
              <option value="">Any colour</option>
              {options.colours.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={brand} onChange={(e) => setBrand(e.target.value)} className={field}>
              <option value="">Any brand</option>
              {options.brands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          {activeFilters > 0 && <button onClick={clear} className="mt-3 text-sm text-gold underline">Clear filters</button>}
        </div>
      )}

      {error && (
        <p className="text-sm text-red-400 mb-4 break-all">
          {/* Firestore's "needs an index" message includes a link that creates it in one tap. */}
          {error.split(/(https:\/\/\S+)/).map((part, i) =>
            part.startsWith("https://") ? <a key={i} href={part} target="_blank" rel="noreferrer" className="underline">Tap here to create the missing index</a> : part)}
        </p>
      )}

      {loading && products.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-2xl bg-obsidian/5 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No products found" description="Try another category, remove some filters, or check back soon." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {filtered.map((p) => <ProductCard key={p.id} product={p} wishlist={wishlist} />)}
        </div>
      )}

      {hasMore && (
        <div className="mt-8 text-center">
          <button onClick={() => load(cursor)} disabled={loading} className="btn-ghost">{loading ? "Loading…" : "Load more"}</button>
        </div>
      )}
    </section>
  );
}
