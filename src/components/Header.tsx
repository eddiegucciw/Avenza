import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/features/cart/cart-store";
import { useAuth } from "@/hooks/useAuth";
import { logout } from "@/features/auth/auth-service";

export function Header() {
  const count = useCartStore((s) => s.count());
  const { user, profile } = useAuth();
  const nav = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur border-b border-obsidian/10">
      <div className="max-w-container mx-auto px-6 h-20 grid grid-cols-3 items-center">
        <nav className="hidden md:flex gap-6 text-sm tracking-wide">
          <Link to="/shop" className="hover:text-champagne">Shop</Link>
          {profile?.role === "seller" && <Link to="/seller" className="hover:text-champagne">Seller</Link>}
          {profile?.role === "admin" && <Link to="/admin" className="hover:text-champagne">Admin</Link>}
        </nav>
        <Link to="/" className="text-center font-display text-3xl tracking-[0.25em]">AVENZA</Link>
        <div className="flex justify-end gap-5 items-center text-sm">
          {user ? (
            <>
              <Link to="/account" className="hidden md:inline text-stone hover:text-champagne">{profile?.fullName ?? user.email}</Link>
              <button onClick={() => { logout(); nav("/"); }} className="hover:text-champagne">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="hover:text-champagne">Login</Link>
              <Link to="/register" className="hover:text-champagne">Register</Link>
            </>
          )}
          <Link to="/cart" className="relative" aria-label="Cart">
            <ShoppingBag className="w-5 h-5" />
            {count > 0 && (
              <span className="absolute -top-2 -right-2 bg-champagne text-white text-[10px] rounded-full h-4 min-w-4 px-1 grid place-items-center">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
