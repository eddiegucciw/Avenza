import { useQuery } from "@tanstack/react-query";
import { doc, getDoc } from "firebase/firestore";
import { useParams } from "react-router-dom";
import { db } from "@/lib/firebase";
import { Order } from "@/types";
import { kes } from "@/lib/utils";

export default function OrderDetail() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data: order, isLoading } = useQuery({
    queryKey: ["order", orderId],
    enabled: !!orderId,
    queryFn: async () => {
      const s = await getDoc(doc(db, "orders", orderId!));
      return s.exists() ? ({ id: s.id, ...s.data() } as Order & { id: string }) : null;
    }
  });

  if (isLoading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!order) return <div className="p-20 text-center text-stone">Order not found.</div>;

  return (
    <section className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Order #{order.id.slice(-8)}</h1>
      <p className="text-stone mb-8">Placed {order.createdAt?.toDate?.().toLocaleString?.() ?? "—"}</p>
      <div className="border border-obsidian/10 p-6 bg-white space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-stone">Status</span><span>{order.status.replaceAll("_", " ")}</span></div>
        <div className="flex justify-between"><span className="text-stone">Payment</span><span>{order.paymentStatus} · {order.paymentMethod}</span></div>
        <div className="flex justify-between"><span className="text-stone">Fulfilment</span><span>{order.fulfilment}</span></div>
        <div className="flex justify-between"><span className="text-stone">Address</span><span>{order.deliveryAddress}, {order.town}, {order.county}</span></div>
        <hr className="my-3 border-obsidian/10" />
        <div className="flex justify-between"><span className="text-stone">Subtotal</span><span>{kes(order.subtotalKes)}</span></div>
        <div className="flex justify-between"><span className="text-stone">Delivery</span><span>{kes(order.deliveryKes)}</span></div>
        <div className="flex justify-between font-medium"><span>Total</span><span>{kes(order.totalKes)}</span></div>
      </div>
    </section>
  );
}
