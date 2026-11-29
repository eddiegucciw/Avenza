import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate } from "react-router-dom";
import { logout } from "@/features/auth/auth-service";

export default function Account() {
  const { profile, user } = useAuth();
  const nav = useNavigate();
  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <div className="flex justify-between items-center mb-10">
        <h1 className="font-display text-4xl">Account</h1>
        <button onClick={() => { logout(); nav("/"); }} className="text-sm border border-obsidian/20 px-4 py-2 hover:border-champagne">
          Sign out
        </button>
      </div>
      <div className="grid md:grid-cols-2 gap-6 max-w-2xl">
        <div className="border border-obsidian/10 p-6 bg-white">
          <p className="text-sm text-stone mb-2">Profile</p>
          <p className="font-medium">{profile?.fullName}</p>
          <p className="text-sm text-stone">{profile?.email ?? user?.email}</p>
          <p className="text-sm text-stone">{profile?.phone}</p>
        </div>
        <Link to="/account/orders" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
          <p className="text-sm text-stone mb-2">Orders</p>
          <p className="font-medium">View your orders →</p>
        </Link>
        {(profile?.role === "seller" || profile?.role === "admin") && (
          <Link to="/seller" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
            <p className="text-sm text-stone mb-2">Seller</p>
            <p className="font-medium">Seller dashboard →</p>
          </Link>
        )}
        {profile?.role === "admin" && (
          <Link to="/admin" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
            <p className="text-sm text-stone mb-2">Admin</p>
            <p className="font-medium">Admin dashboard →</p>
          </Link>
        )}
        {(profile?.role === "customer" || profile?.role === "admin") && (
          <Link to="/seller-registration" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
            <p className="text-sm text-stone mb-2">Sell on AVENZA</p>
            <p className="font-medium">Apply to be a seller →</p>
          </Link>
        )}
      </div>
    </section>
  );
}
