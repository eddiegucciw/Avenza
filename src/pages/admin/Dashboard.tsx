import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "@/lib/firebase";

async function count(col: string, ...clauses: any[]) {
  const snap = await getDocs(query(collection(db, col), ...clauses));
  return snap.size;
}

export default function AdminDashboard() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => ({
      users: await count("users"),
      sellers: await count("users", where("role", "==", "seller")),
      applications: await count("sellerApplications", where("status", "==", "PENDING")),
      products: await count("products"),
      pendingProducts: await count("products", where("status", "==", "PENDING_APPROVAL")),
      orders: await count("orders")
    })
  });

  const s = stats.data;
  const card = (label: string, value: number | undefined) => (
    <div className="border border-obsidian/10 p-6 bg-white">
      <p className="text-sm text-stone mb-2">{label}</p>
      <p className="font-display text-3xl">{value ?? "—"}</p>
    </div>
  );

  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-10">Admin dashboard</h1>
      <div className="grid md:grid-cols-3 gap-4 mb-10">
        {card("Users", s?.users)}
        {card("Sellers", s?.sellers)}
        {card("Pending applications", s?.applications)}
        {card("Products", s?.products)}
        {card("Pending products", s?.pendingProducts)}
        {card("Orders", s?.orders)}
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Link to="/admin/applications" className="border border-obsidian/10 p-6 bg-white hover:border-champagne">
          Review seller applications →
        </Link>
        <Link to="/admin/products" className="border border-obsidian/10 p-6 bg-white hover:border-champagne">
          Moderate products →
        </Link>
        <Link to="/admin/orders" className="border border-obsidian/10 p-6 bg-white hover:border-champagne">
          View orders →
        </Link>
        <Link to="/admin/plans" className="border border-obsidian/10 p-6 bg-white hover:border-champagne">
          Manage subscription plans →
        </Link>
        <Link to="/admin/users" className="border border-obsidian/10 p-6 bg-white hover:border-champagne">
          Manage users →
        </Link>
      </div>
    </section>
  );
}
