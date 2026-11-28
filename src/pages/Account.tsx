import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";

export default function Account() {
  const { profile, user } = useAuth();
  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-10">Account</h1>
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
        {profile?.role === "seller" && (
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
        {profile?.role === "customer" && (
          <Link to="/seller-registration" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
            <p className="text-sm text-stone mb-2">Sell on AVENZA</p>
            <p className="font-medium">Apply to be a seller →</p>
          </Link>
        )}
      </div>
    </section>
  );
}
