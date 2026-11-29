import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { kes } from "@/lib/utils";

type AdminStats = {
  users: number;
  sellers: number;
  applications: number;
  live: number;
  pendingProducts: number;
  orders: number;
  activeSubs: number;
  merch: number;
  subs: number;
  successRate: string;
};

export default function AdminDashboard() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => api<AdminStats>("admin/stats", {}),
    staleTime: 120_000,
    retry: 1
  });

  const s = stats.data;

  const card = (label: string, value: string | number | undefined) => (
    <div className="border border-obsidian/10 p-6 bg-white">
      <p className="text-sm text-stone mb-2">{label}</p>
      <p className="font-display text-3xl">
        {stats.isLoading ? "…" : value ?? "—"}
      </p>
    </div>
  );

  const tile = (to: string, text: string) => (
    <Link
      to={to}
      className="border border-obsidian/10 p-6 bg-white hover:border-champagne"
    >
      {text} →
    </Link>
  );

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">
        Admin dashboard
      </h1>

      {stats.isError && (
        <div className="mb-6 border border-red-300 bg-red-50 p-4 text-red-700">
          <p className="font-semibold">Unable to load dashboard statistics.</p>
          <p className="text-sm mt-1">
            {stats.error instanceof Error
              ? stats.error.message
              : "Please try again."}
          </p>
          <button
            onClick={() => stats.refetch()}
            className="underline mt-2 text-sm"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        {card("Users", s?.users)}
        {card("Sellers", s?.sellers)}
        {card("Pending applications", s?.applications)}
        {card("Products awaiting approval", s?.pendingProducts)}
        {card("Live products", s?.live)}
        {card("Orders", s?.orders)}
        {card("Subscriptions activated", s?.activeSubs)}
        {card("M-PESA success rate", s?.successRate)}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-10">
        {card("Merchandise paid via M-PESA", s ? kes(s.merch) : undefined)}
        {card("Subscription revenue", s ? kes(s.subs) : undefined)}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {tile("/admin/pochi", "Confirm Pochi la Biashara payments")}
        {tile("/admin/applications", "Review seller applications")}
        {tile("/admin/products", "Moderate products")}
        {tile("/admin/orders", "View orders")}
        {tile("/admin/subscriptions", "Seller payments: paid & not paid")}
        {tile("/admin/plans", "Subscription plans & prices")}
        {tile("/admin/users", "Manage users")}
        {tile("/admin/settings", "Delivery fee & payment settings")}
      </div>
    </section>
  );
}
