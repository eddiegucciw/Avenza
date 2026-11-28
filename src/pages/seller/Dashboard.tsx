
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function SellerDashboard() {
  const { profile } = useAuth();
  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Seller dashboard</h1>
      <p className="text-stone mb-10">Welcome back, {profile?.fullName}.</p>
      <div className="grid md:grid-cols-3 gap-6">
        <Link to="/seller/store" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
          <p className="text-sm text-stone mb-2">Store</p>
          <p className="font-medium">Manage store profile →</p>
        </Link>
        <Link to="/seller/products" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
          <p className="text-sm text-stone mb-2">Products</p>
          <p className="font-medium">Manage products →</p>
        </Link>
        <Link to="/seller/orders" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
          <p className="text-sm text-stone mb-2">Orders</p>
          <p className="font-medium">View orders →</p>
        </Link>
        <Link to="/seller/subscription" className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
          <p className="text-sm text-stone mb-2">Subscription</p>
          <p className="font-medium">Manage plan →</p>
        </Link>
      </div>
    </section>
  );
}