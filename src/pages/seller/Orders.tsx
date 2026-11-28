import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, getDocs, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { SellerOrder } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

const TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_PICKUP", "SHIPPED"],
  READY_FOR_PICKUP: ["DELIVERED"],
  SHIPPED: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"]
};

export default function SellerOrders() {
  const { user } = useAuth();
  const { data: orders = [], isLoading, refetch } = useQuery({
    queryKey: ["seller-orders", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      const q = query(collection(db, "sellerOrders"), where("sellerId", "==", user!.uid), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (SellerOrder & { id: string })[];
    }
  });

  async function transition(id: string, next: string) {
    await updateDoc(doc(db, "sellerOrders", id), { status: next, updatedAt: serverTimestamp() });
    refetch();
  }

  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-10">Orders</h1>
      {isLoading ? <p className="text-stone">Loading…</p> : orders.length === 0 ? (
        <EmptyState title="No orders yet" description="When a customer buys your products, their orders appear here." />
      ) : (
        <div className="space-y-4">
          {orders.map(o => (
            <div key={o.id} className="border border-obsidian/10 p-6 bg-white">
              <div className="flex justify-between mb-3">
                <div>
                  <p className="font-medium">Order #{o.orderId.slice(-8)}</p>
                  <p className="text-xs text-stone">{o.createdAt?.toDate?.().toLocaleString?.() ?? "—"}</p>
                </div>
                <span className="text-sm">{o.status.replaceAll("_", " ")}</span>
              </div>
              <div className="text-sm text-stone mb-3">
                {o.items.map(i => <div key={i.variantId}>{i.name} · {i.size} · {i.colour} × {i.qty}</div>)}
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium">{kes(o.totalKes)}</span>
                <div className="flex gap-2">
                  {(TRANSITIONS[o.status] ?? []).map(next => (
                    <button key={next} onClick={() => transition(o.id, next)}
                      className="text-sm border border-obsidian/20 px-3 py-1.5 hover:border-champagne">
                      Mark {next.replaceAll("_", " ").toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
