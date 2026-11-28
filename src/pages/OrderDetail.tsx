import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { Link, useLocation, useParams } from "react-router-dom";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Order, SellerOrder } from "@/types";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";

const label = (s: string) => s.replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function OrderDetail() {
  const { orderId } = useParams<{ orderId: string }>();
  const { user } = useAuth();
  const location = useLocation() as { state?: { justPlaced?: boolean } };
  const [order, setOrder] = useState<(Order & { id: string }) | null | undefined>(undefined);
  const [parts, setParts] = useState<(SellerOrder & { id: string })[]>([]);
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    return onSnapshot(
      doc(db, C.orders, orderId),
      (s) => setOrder(s.exists() ? ({ id: s.id, ...s.data() } as Order & { id: string }) : null),
      () => setOrder(null)
    );
  }, [orderId]);

  useEffect(() => {
    if (!orderId || !user) return;
    const q = query(collection(db, C.sellerOrders), where("orderId", "==", orderId), where("customerId", "==", user.uid));
    return onSnapshot(q, (snap) => setParts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SellerOrder & { id: string })));
  }, [orderId, user]);

  async function checkPayment() {
    setChecking(true); setCheckMsg(null);
    try {
      const r = await api<{ status: string; message?: string }>("payments/check", { orderId });
      setCheckMsg(r.status === "PENDING" ? r.message ?? "Still waiting for M-PESA." : `Payment ${r.status.toLowerCase()}.`);
    } catch (e) {
      setCheckMsg(e instanceof Error ? e.message : "Could not check payment.");
    } finally {
      setChecking(false);
    }
  }

  if (order === undefined) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!order) return <div className="p-20 text-center text-stone">Order not found.</div>;

  const waitingForMpesa = order.paymentMethod === "MPESA" && order.status === "PENDING_PAYMENT";

  return (
    <section className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <Link to="/account/orders" className="text-sm text-stone hover:text-champagne">← All orders</Link>
      <h1 className="font-display text-4xl mt-4 mb-2">Order #{order.id.slice(-8)}</h1>
      <p className="text-stone mb-8">Placed {order.createdAt?.toDate?.().toLocaleString?.() ?? "just now"}</p>

      {waitingForMpesa && (
        <div className="border border-champagne bg-white p-5 mb-6 text-sm">
          <p className="font-medium mb-1">Waiting for your M-PESA payment</p>
          <p className="text-stone mb-3">
            {location.state?.justPlaced ? "We've sent a prompt to your phone. " : ""}
            Enter your M-PESA PIN to pay {kes(order.totalKes)}. This page updates automatically.
          </p>
          <button onClick={checkPayment} disabled={checking}
            className="border border-obsidian/20 px-4 py-2 hover:border-champagne disabled:opacity-60">
            {checking ? "Checking…" : "I've paid — check status"}
          </button>
          {checkMsg && <p className="mt-2 text-stone">{checkMsg}</p>}
        </div>
      )}
      {order.status === "CANCELLED" && order.paymentStatus === "FAILED" && (
        <div className="border border-red-400/40 bg-white p-5 mb-6 text-sm text-red-400">
          This order was cancelled because the M-PESA payment didn't go through. You were not charged.
        </div>
      )}

      <div className="border border-obsidian/10 p-6 bg-white space-y-3 text-sm mb-6">
        <div className="flex justify-between"><span className="text-stone">Status</span><span>{label(order.status)}</span></div>
        <div className="flex justify-between">
          <span className="text-stone">Payment</span>
          <span>{label(order.paymentStatus)} · {order.paymentMethod === "COD" ? "Cash on delivery" : "M-PESA"}</span>
        </div>
        <div className="flex justify-between"><span className="text-stone">Fulfilment</span><span>{label(order.fulfilment)}</span></div>
        {order.fulfilment === "DELIVERY" && (
          <div className="flex justify-between gap-6">
            <span className="text-stone">Address</span>
            <span className="text-right">{order.deliveryAddress}, {order.town}, {order.county}</span>
          </div>
        )}
        <hr className="my-3 border-obsidian/10" />
        <div className="flex justify-between"><span className="text-stone">Subtotal</span><span>{kes(order.subtotalKes)}</span></div>
        <div className="flex justify-between"><span className="text-stone">Delivery</span><span>{kes(order.deliveryKes)}</span></div>
        <div className="flex justify-between font-medium"><span>Total</span><span>{kes(order.totalKes)}</span></div>
      </div>

      <h2 className="font-display text-2xl mb-4">Items</h2>
      <div className="space-y-4">
        {parts.map((p) => (
          <div key={p.id} className="border border-obsidian/10 bg-white p-5">
            <div className="flex justify-between text-sm mb-3">
              <span className="font-medium">{p.storeName || "Seller"}</span>
              <span className="text-stone">{label(p.status)}</span>
            </div>
            {p.fulfilment === "PICKUP" && p.pickupAddress && (
              <p className="text-xs text-stone mb-3">Pickup: {p.pickupAddress}</p>
            )}
            {p.items.map((i) => (
              <div key={i.variantId} className="flex gap-3 py-2 text-sm">
                <div className="w-14 h-16 bg-ivory overflow-hidden shrink-0">
                  {i.image && <img src={i.image} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1">
                  <p>{i.name}</p>
                  <p className="text-stone">{i.size} · {i.colour} × {i.qty}</p>
                </div>
                <span>{kes(i.lineTotalKes)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
