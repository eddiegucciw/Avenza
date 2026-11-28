import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, getDocs } from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Order } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";

export default function AccountOrders() {
  const { user } = useAuth();
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      const q = query(collection(db, C.orders), where("customerId", "==", user!.uid), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Order & { id: string })[];
    }
  });

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Your orders</h1>
      {isLoading ? <p className="text-stone">Loading…</p> : orders.length === 0 ? (
        <EmptyState title="No orders yet" description="When you place an order it will appear here."
          action={<Link to="/shop" className="underline hover:text-champagne">Start shopping</Link>} />
      ) : (
        <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {orders.map(o => (
            <Link key={o.id} to={`/account/orders/${o.id}`}
              className="grid grid-cols-2 md:grid-cols-4 gap-4 py-5 hover:bg-ivory">
              <div>
                <p className="text-xs text-stone uppercase tracking-wide">Order</p>
                <p className="font-medium">#{o.id.slice(-8)}</p>
              </div>
              <div>
                <p className="text-xs text-stone uppercase tracking-wide">Date</p>
                <p className="text-sm">{o.createdAt?.toDate?.().toLocaleDateString?.() ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-stone uppercase tracking-wide">Status</p>
                <p className="text-sm">{o.status.replaceAll("_", " ")}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-stone uppercase tracking-wide">Total</p>
                <p className="font-medium">{kes(o.totalKes)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
