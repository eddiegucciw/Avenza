import { useQuery } from "@tanstack/react-query";
import { collection, orderBy, query, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Order } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";

export default function AdminOrders() {
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, C.orders), orderBy("createdAt", "desc")));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Order & { id: string })[];
    }
  });
  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Orders</h1>
      {isLoading ? <p className="text-stone">Loading…</p> : orders.length === 0 ? (
        <EmptyState title="No orders yet" description="All customer orders across sellers will appear here." />
      ) : (
        <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {orders.map(o => (
            <div key={o.id} className="grid grid-cols-4 gap-4 py-4 text-sm">
              <span>#{o.id.slice(-8)}</span>
              <span>{o.customerName}</span>
              <span>{o.status.replaceAll("_", " ")} · {o.paymentStatus}</span>
              <span className="text-right">{kes(o.totalKes)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
