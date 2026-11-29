import { useQuery } from "@tanstack/react-query";
import { collection, getAggregateFromServer, getCountFromServer, query, sum, where, QueryConstraint } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "@/lib/firebase";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";

const count = async (col: string, ...clauses: QueryConstraint[]) =>
  (await getCountFromServer(query(collection(db, col), ...clauses))).data().count;

const total = async (col: string) =>
  (await getAggregateFromServer(query(collection(db, col), where("status", "==", "SUCCESSFUL")), { t: sum("amountKes") })).data().t ?? 0;

export default function AdminDashboard() {
  const { data: s } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [users, sellers, applications, live, pendingProducts, orders, activeSubs, merch, subs, payOk, payAll] = await Promise.all([
        count(C.users),
        count(C.users, where("role", "==", "seller")),
        count(C.sellerApplications, where("status", "==", "PENDING")),
        count(C.products, where("status", "==", "PUBLISHED")),
        count(C.products, where("status", "==", "PENDING_APPROVAL")),
        count(C.orders),
        count(C.subscriptions, where("status", "==", "ACTIVE")),
        total(C.payments),
        total(C.subscriptionPayments),
        count(C.payments, where("status", "==", "SUCCESSFUL")),
        count(C.payments, where("status", "in", ["SUCCESSFUL", "FAILED", "CANCELLED", "EXPIRED"]))
      ]);
      return { users, sellers, applications, live, pendingProducts, orders, activeSubs, merch, subs,
        successRate: payAll ? `${Math.round((payOk / payAll) * 100)}%` : "—" };
    }
  });

  const card = (label: string, value: string | number | undefined) => (
    <div className="border border-obsidian/10 p-6 bg-white">
      <p className="text-sm text-stone mb-2">{label}</p>
      <p className="font-display text-3xl">{value ?? "—"}</p>
    </div>
  );
  const tile = (to: string, text: string) => (
    <Link to={to} className="border border-obsidian/10 p-6 bg-white hover:border-champagne">{text} →</Link>
  );

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Admin dashboard</h1>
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
