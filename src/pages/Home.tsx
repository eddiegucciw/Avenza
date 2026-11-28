import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { CATEGORIES } from "@/lib/categories";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/EmptyState";
import { useWishlist } from "@/hooks/useWishlist";
import { PlatformSettings, Product } from "@/types";

const SLIDES = [
  { image: "/brand/hero.jpg", top: "Step Up", accent: "Your Style", sub: ["Premium Fashion.", "Unbeatable Prices."], to: "/shop" },
  { image: "/brand/sneaker-promo.jpg", top: "Fresh Kicks", accent: "Every Day", sub: ["Sneakers for every step,", "from sellers you can trust."], to: "/shop/sneakers" },
  { image: "/brand/bag.jpg", top: "Shop Local.", accent: "Shop Bold.", sub: ["Independent Kenyan stores,", "one marketplace."], to: "/shop" }
];

function Hero() {
  const [i, setI] = useState(0);
  const touch = useRef<number | null>(null);

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 5500);
    return () => clearInterval(t);
  }, [i]);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-obsidian/10 bg-[#0F0F12] h-[13.5rem] sm:h-[17rem] md:h-[24rem]"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) setI((n) => (n + (dx < 0 ? 1 : SLIDES.length - 1)) % SLIDES.length);
        touch.current = null;
      }}>
      {/* gold light streaks */}
      <div className="pointer-events-none absolute -left-10 bottom-10 h-[2px] w-[70%] rotate-[-14deg] bg-gradient-to-r from-transparent via-gold to-transparent opacity-70 blur-[1px]" />
      <div className="pointer-events-none absolute left-1/4 top-6 h-[2px] w-[60%] rotate-[-28deg] bg-gradient-to-r from-transparent via-gold-light to-transparent opacity-50 blur-[1px]" />

      {SLIDES.map((s, n) => (
        <div key={s.image} className={`absolute inset-0 transition-opacity duration-700 ${n === i ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
          <img src={s.image} alt="" className="absolute right-0 top-0 h-full w-[64%] md:w-[55%] object-cover object-center" />
          <div className="absolute inset-y-0 left-[30%] w-[20%] bg-gradient-to-r from-[#0F0F12] to-transparent" />
          <div className="relative z-10 flex h-full max-w-[60%] md:max-w-[50%] flex-col justify-center pl-5 md:pl-12">
            <h1 className="font-display italic font-extrabold leading-[1.02] text-[2rem] sm:text-[2.6rem] md:text-[3.6rem]">
              {s.top}<br /><span>{s.accent.split(" ").slice(0, -1).join(" ")} </span>
              <span className="text-gold">{s.accent.split(" ").slice(-1)}</span>
            </h1>
            <p className="mt-2 md:mt-4 text-[0.8rem] sm:text-base md:text-lg leading-snug text-obsidian/90">{s.sub[0]}<br />{s.sub[1]}</p>
            <Link to={s.to} className="btn-gold mt-3 md:mt-6 self-start !px-5 !py-2 md:!px-7 md:!py-3 text-sm md:text-base">
              Shop Now <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ))}

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex gap-2">
        {SLIDES.map((_, n) => (
          <button key={n} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`}
            className={`h-2.5 w-2.5 rounded-full transition-colors ${n === i ? "bg-gold" : "bg-obsidian/35"}`} />
        ))}
      </div>
    </section>
  );
}

function Categories() {
  return (
    <section className="grid grid-cols-6 gap-1.5 sm:gap-3">
      {CATEGORIES.slice(0, 6).map((c) => (
        <Link key={c.slug} to={`/shop/${c.slug}`}
          className="group overflow-hidden rounded-xl border border-obsidian/10 bg-gradient-to-b from-[#2A2A30] to-[#141417] hover:border-gold transition-colors">
          <div className="aspect-[1.05] overflow-hidden">
            <img src={c.image} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
          </div>
          <p className="py-1 sm:py-2 text-center text-[0.62rem] sm:text-sm font-medium truncate px-0.5">{c.label}</p>
        </Link>
      ))}
    </section>
  );
}

function Promos({ maxDiscount, freeDelivery }: { maxDiscount: number; freeDelivery: boolean }) {
  return (
    <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
      <Link to="/shop/sneakers" className="relative flex items-center overflow-hidden rounded-2xl bg-gradient-to-br from-promo-from to-promo-to h-[7.2rem] sm:h-40 md:h-48">
        <img src="/brand/sneaker-promo.jpg" alt="" className="h-full w-[48%] object-cover" />
        <div className="flex-1 pr-2 sm:pr-4">
          {maxDiscount >= 10 ? (
            <>
              <p className="font-display text-[0.8rem] sm:text-xl leading-tight text-paper">Up to</p>
              <p className="font-display font-extrabold text-[1.2rem] sm:text-3xl md:text-4xl leading-none text-gold">{maxDiscount}% OFF</p>
            </>
          ) : (
            <>
              <p className="font-display text-[0.8rem] sm:text-xl leading-tight text-paper">Fresh</p>
              <p className="font-display font-extrabold text-[1.2rem] sm:text-3xl md:text-4xl leading-none text-gold">Sneakers</p>
            </>
          )}
          <p className="mt-0.5 text-[0.62rem] sm:text-sm text-paper/90">On Top Brands</p>
          <span className="mt-1.5 sm:mt-3 inline-flex items-center gap-1 rounded-full border border-paper/70 px-2 sm:px-4 py-0.5 sm:py-1.5 text-[0.58rem] sm:text-sm text-paper">
            Shop Sneakers <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
          </span>
        </div>
      </Link>

      <Link to="/shop" className="relative flex items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#E9B44C] via-[#8A6A2C] to-[#2A2216] h-[7.2rem] sm:h-40 md:h-48">
        <img src="/brand/bag.jpg" alt="" className="h-full w-[42%] object-cover" />
        <div className="flex-1 pr-2 sm:pr-4 text-right">
          <p className="font-display font-bold text-[0.85rem] sm:text-2xl md:text-3xl leading-tight text-paper">{freeDelivery ? "Free Delivery" : "Fast Delivery"}</p>
          <p className="text-[0.62rem] sm:text-base text-paper/95">Across Kenya 🇰🇪</p>
          <span className="mt-1.5 sm:mt-3 inline-flex items-center gap-1 rounded-full border border-paper/80 px-2.5 sm:px-5 py-0.5 sm:py-1.5 text-[0.62rem] sm:text-sm text-paper">
            Shop Now <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
          </span>
        </div>
      </Link>
    </section>
  );
}

function FashionForEveryone() {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-obsidian/10 bg-[#0F0F12] h-[8.5rem] sm:h-48 md:h-60">
      <div className="pointer-events-none absolute right-[-10%] top-[-30%] h-[160%] w-[45%] rounded-full border-[10px] border-gold/70 blur-[1px]" />
      <img src="/brand/woman.jpg" alt="" className="absolute left-0 top-0 h-full w-[40%] object-cover" />
      <div className="absolute inset-y-0 left-[30%] w-[15%] bg-gradient-to-r from-transparent to-[#0F0F12]" />
      <div className="relative z-10 ml-[42%] flex h-full flex-col items-center justify-center pr-3 text-center">
        <h2 className="font-display font-bold text-[1.15rem] sm:text-3xl md:text-4xl">Fashion for Everyone</h2>
        <p className="mt-1 text-[0.72rem] sm:text-base text-obsidian/90">
          <Link to="/shop/mens-fashion" className="hover:text-gold">Men</Link>
          <span className="mx-2 text-gold">•</span>
          <Link to="/shop/womens-fashion" className="hover:text-gold">Women</Link>
          <span className="mx-2 text-gold">•</span>
          <Link to="/shop/childrens-fashion" className="hover:text-gold">Kids</Link>
        </p>
        <Link to="/categories" className="btn-gold mt-2 sm:mt-4 !px-4 !py-1.5 sm:!px-6 sm:!py-2.5 text-[0.72rem] sm:text-base">
          Explore Collection <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}

export default function Home() {
  const wishlist = useWishlist();

  const trending = useQuery({
    queryKey: ["home", "trending"],
    queryFn: async () => {
      const q = query(collection(db, C.products), where("status", "==", "PUBLISHED"), orderBy("salesCount", "desc"), limit(8));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });

  const { data: settings } = useQuery({
    queryKey: ["platformSettings"],
    queryFn: async () => ((await getDoc(doc(db, C.platformSettings, "main"))).data() ?? {}) as PlatformSettings
  });

  const products = trending.data ?? [];
  const maxDiscount = useMemo(() => products.reduce((m, p) =>
    p.discountedPriceKes && p.discountedPriceKes < p.priceKes ? Math.max(m, Math.round((1 - p.discountedPriceKes / p.priceKes) * 100)) : m, 0), [products]);

  return (
    <div className="max-w-container mx-auto px-4 md:px-6 py-4 space-y-5 md:space-y-8">
      <Hero />
      <Categories />
      <Promos maxDiscount={maxDiscount} freeDelivery={(settings?.deliveryFeeKes ?? 0) === 0} />

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl md:text-3xl">🔥 Trending Products</h2>
          <Link to="/shop" className="flex items-center gap-1 text-gold text-sm sm:text-base font-medium">
            See All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {trending.isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, n) => <div key={n} className="aspect-[3/4] rounded-2xl bg-obsidian/5 animate-pulse" />)}
          </div>
        ) : products.length === 0 ? (
          <EmptyState title="No products yet" description="The first products will appear here as soon as sellers list them."
            action={<Link to="/seller-registration" className="btn-gold">Become a seller</Link>} />
        ) : (
          <div className="-mx-4 px-4 flex gap-2.5 overflow-x-auto snap-x no-scrollbar sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible">
            {products.map((p) => (
              <div key={p.id} className="snap-start shrink-0 w-[42%] sm:w-auto">
                <ProductCard product={p} wishlist={wishlist} />
              </div>
            ))}
          </div>
        )}
      </section>

      <FashionForEveryone />
    </div>
  );
}
