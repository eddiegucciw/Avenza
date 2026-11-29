import { Link, useNavigate } from "react-router-dom";
import { Bell, ChevronRight, LayoutDashboard, LogIn, LogOut, MessageCircle, Package, ShieldCheck, ShoppingCart, Store } from "lucide-react";
import { useChats } from "@/hooks/useChats";
import { useAuth } from "@/hooks/useAuth";
import { logout } from "@/features/auth/auth-service";

export default function More() {
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const { unread } = useChats();
  const items = [
    { to: "/cart", label: "Cart", icon: ShoppingCart, show: true },
    { to: "/account/orders", label: "My orders", icon: Package, show: !!user },
    { to: "/chats", label: unread ? `Messages (${unread} new)` : "Messages", icon: MessageCircle, show: !!user },
    { to: "/notifications", label: "Notifications", icon: Bell, show: !!user },
    { to: "/seller-registration", label: "Sell on AVENZA", icon: Store, show: profile?.role !== "seller" },
    { to: "/seller", label: "Seller dashboard", icon: LayoutDashboard, show: profile?.role === "seller" || profile?.role === "admin" },
    { to: "/admin", label: "Admin dashboard", icon: ShieldCheck, show: profile?.role === "admin" }
  ].filter((i) => i.show);

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-6">
      <h1 className="font-display text-3xl mb-5">More</h1>
      <div className="rounded-2xl border border-obsidian/10 bg-white divide-y divide-obsidian/10">
        {items.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-2 first:rounded-t-2xl last:rounded-b-2xl">
            <Icon className="w-5 h-5 text-gold" /><span className="flex-1">{label}</span><ChevronRight className="w-4 h-4 text-stone" />
          </Link>
        ))}
      </div>
      {user ? (
        <button onClick={() => { logout(); nav("/"); }} className="btn-ghost mt-6 w-full"><LogOut className="w-4 h-4" /> Sign out</button>
      ) : (
        <Link to="/login" className="btn-gold mt-6 w-full"><LogIn className="w-4 h-4" /> Sign in</Link>
      )}
      <p className="mt-8 text-center text-xs text-stone">AVENZA · Fashion • Style • You</p>
    </section>
  );
}
