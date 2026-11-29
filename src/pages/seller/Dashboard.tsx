import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { collection, doc, getAggregateFromServer, getCountFromServer, getDoc, query, sum, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Store } from "@/types";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";

const OPEN = ["CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "SHIPPED", "OUT_FOR_DELIVERY"];

export default function SellerDashboard() {
  const { user, profile } = useAuth();
  const uid = user?.uid;

  const { data } = useQuery({
    queryKey: ["seller-dashboard", uid],
    enabled: !!uid,
    queryFn: async () => {
      const mine = where("sellerId", "==", uid);
      const [storeSnap, products, live, open, paid] = await Promise.all([
        getDoc(doc(db, C.stores, uid!)),
        getCountFromServer(query(collection(db, C.products), mine)),
        getCountFromServer(query(collection(db, C.products), mine, where("status", "==", "PUBLISHED"))),
        getCountFromServer(query(collection(db, C.sellerOrders), mine, where("status", "in", OPEN))),
        getAggregateFromServer(query(collection(db, C.sellerOrders), mine, where("paymentStatus", "==", "PAID")),
          { total: sum("totalKes") })
      ]);
      return {
        store: storeSnap.exists() ? (storeSnap.data() as Store) : null,
        products: products.data().count,
        live: live.data().count,
        open: open.data().count,
        sales: paid.data().total ?? 0
      };
    }
  });

  const expires = data?.store?.subscriptionExpiresAt?.toMillis?.() ?? 0;
  const active = data?.store?.subscriptionStatus === "ACTIVE" && expires > Date.now();

  const stat = (label: string, value: string | number | undefined) => (
    <div className="border border-obsidian/10 p-6 bg-white">
      <p className="text-sm text-stone mb-2">{label}</p>
      <p className="font-display text-3xl">{value ?? "—"}</p>
    </div>
  );
  const tile = (to: string, title: string, text: string) => (
    <Link to={to} className="border border-obsidian/10 p-6 bg-white hover:border-champagne transition-colors">
      <p className="text-sm text-stone mb-2">{title}</p>
      <p className="font-medium">{text} →</p>
    </Link>
  );

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-2">Seller dashboard</h1>
      <p className="text-stone mb-6">Welcome back, {profile?.fullName}.</p>

      {data && !active && (
        <div className="border border-champagne bg-white p-5 mb-8 text-sm">
          {expires ? "Your subscription has expired." : "You don't have an active subscription yet."}{" "}
          Products can't be published and customers can't order until you{" "}
          <Link to="/seller/subscription" className="underline hover:text-champagne">subscribe</Link>.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {stat("Paid sales", data ? kes(data.sales) : undefined)}
        {stat("Open orders", data?.open)}
        {stat("Live products", data?.live)}
        {stat("All products", data?.products)}
      </div>

      <div className="grid md:grid-cols-5 gap-4">
        {tile("/seller/store", "Store", "Manage store profile")}
        {tile("/seller/products", "Products", "Manage products & stock")}
        {tile("/seller/orders", "Orders", "Fulfil orders")}
        {tile("/chats", "Messages", "Chat with customers")}
        {tile("/seller/subscription", "Subscription", active ? `Active until ${new Date(expires).toLocaleDateString()}` : "Choose a plan")}
      </div>
    </section>
  );
}
