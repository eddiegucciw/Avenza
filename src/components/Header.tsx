import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Bell, Search, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useCartStore } from "@/features/cart/cart-store";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/hooks/useNotifications";
import { Logo } from "./Logo";
import { BackButton, TOP_LEVEL } from "./BackButton";

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-red-600 text-[0.65rem] font-bold leading-[1.15rem] text-center text-paper">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Header() {
  const count = useCartStore((s) => s.count());
  const { user, profile } = useAuth();
  const { unread } = useNotifications();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  useEffect(() => { setQ(params.get("q") ?? ""); }, [params]);

  // Dashboards and forms are cleaner without the shop search bar.
  const showSearch = !/^\/(seller|admin|checkout|login|register|account\/orders\/)/.test(pathname);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    nav(term ? `/search?q=${encodeURIComponent(term)}` : "/shop");
  }

  const link = ({ isActive }: { isActive: boolean }) => `hover:text-gold ${isActive ? "text-gold" : "text-obsidian/80"}`;

  return (
    <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur border-b border-obsidian/5 pt-[env(safe-area-inset-top)]">
      <div className="max-w-container mx-auto px-4 md:px-6 pt-3 pb-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BackButton />
            <Link to="/" aria-label="AVENZA home"><Logo compact={!TOP_LEVEL.has(pathname)} /></Link>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <NavLink to="/shop" className={link}>Shop</NavLink>
            <NavLink to="/categories" className={link}>Categories</NavLink>
            <NavLink to="/wishlist" className={link}>Wishlist</NavLink>
            <NavLink to="/account" className={link}>Account</NavLink>
            {(profile?.role === "seller" || profile?.role === "admin") && <NavLink to="/seller" className={link}>Seller</NavLink>}
            {profile?.role === "admin" && <NavLink to="/admin" className={link}>Admin</NavLink>}
            {!user && <NavLink to="/login" className={link}>Sign in</NavLink>}
          </nav>

          <div className="flex items-center gap-5">
            <Link to={user ? "/notifications" : "/login"} className="relative" aria-label="Notifications">
              <Bell className="w-7 h-7" strokeWidth={1.7} />
              <Badge n={unread} />
            </Link>
            <Link to="/cart" className="relative" aria-label="Cart">
              <ShoppingCart className="w-7 h-7" strokeWidth={1.7} />
              <Badge n={count} />
            </Link>
          </div>
        </div>

        {showSearch && (
          <form onSubmit={submit} className="mt-4 flex items-center gap-3">
            <label className="flex-1 flex items-center gap-3 h-12 rounded-full bg-surface-2 px-5 focus-within:ring-1 focus-within:ring-gold">
              <Search className="w-5 h-5 shrink-0 text-obsidian" />
              <input value={q} onChange={(e) => setQ(e.target.value)} type="search" enterKeyHint="search"
                placeholder="Search for clothes, shoes, or accessories..."
                className="w-full bg-transparent outline-none text-sm md:text-base" />
            </label>
            <Link to={`/shop?filters=open${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`} aria-label="Filters"
              className="h-12 w-12 shrink-0 grid place-items-center rounded-full bg-surface-2 text-gold hover:bg-surface-3">
              <SlidersHorizontal className="w-5 h-5" />
            </Link>
          </form>
        )}
      </div>
    </header>
  );
}
