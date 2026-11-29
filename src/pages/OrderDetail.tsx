import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { Link, useLocation, useParams } from "react-router-dom";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Order, SellerOrder } from "@/types";
import { kes, mapsLink } from "@/lib/utils";
import { StarPicker } from "@/components/Stars";
import { C } from "@/lib/collections";

/** Lets the customer rate a store once their part of the order is delivered (one rating per store, editable). */
function RateStore({ part }: { part: SellerOrder & { id: string } }) {
  const { user, profile } = useAuth();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = `${part.sellerId}_${user?.uid}`;

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, C.storeRatings, id)).then((s) => {
      if (s.exists()) { setStars(Number(s.get("stars")) || 0); setComment(String(s.get("comment") ?? "")); setSaved(true); }
    }).catch(() => {});
  }, [id, user]);

  async function save() {
    if (!user || stars < 1) { setError("Tap the stars to rate."); return; }
    setBusy(true); setError(null);
    try {
      await setDoc(doc(db, C.storeRatings, id), {
        storeId: part.sellerId, userId: user.uid, userName: (profile?.fullName ?? "").split(" ")[0] || "Customer",
        stars, comment: comment.trim().slice(0, 500), sellerOrderId: part.id,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your rating.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-ivory p-3 text-sm">
      <p className="mb-2">{saved ? "Your rating for this store" : `Rate ${part.storeName || "this store"}`}</p>
      <StarPicker value={stars} onChange={(n) => { setStars(n); setSaved(false); }} />
      <textarea value={comment} onChange={(e) => { setComment(e.target.value); setSaved(false); }} rows={2} maxLength={500}
        placeholder="Say something about the store (optional)"
        className="mt-2 w-full border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" />
      {error && <p className="text-red-400 mt-1">{error}</p>}
      {!saved && <button onClick={save} disabled={busy} className="btn-gold mt-2 disabled:opacity-50">{busy ? "Saving…" : "Submit rating"}</button>}
      {saved && <p className="mt-2 text-green-400">Thanks for rating!</p>}
    </div>
  );
}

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
  const waitingForPochi = order.paymentMethod === "POCHI" && order.status === "PENDING_PAYMENT";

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
      {waitingForPochi && (
        <div className="border border-champagne bg-white p-5 mb-6 text-sm">
          <p className="font-medium mb-1">Checking your Pochi la Biashara payment</p>
          <p className="text-stone">
            We received your M-PESA code <b className="text-obsidian">{order.pochiCode}</b>. Your order will be confirmed as soon as
            AVENZA checks the payment. This page updates automatically.
          </p>
        </div>
      )}
      {order.status === "CANCELLED" && order.paymentStatus === "FAILED" && order.paymentMethod === "POCHI" && (
        <div className="border border-red-400/40 bg-white p-5 mb-6 text-sm text-red-400">
          This order was cancelled because we couldn't verify your Pochi payment. If you did pay, please contact AVENZA with your M-PESA code.
        </div>
      )}
      {order.status === "CANCELLED" && order.paymentStatus === "FAILED" && order.paymentMethod === "MPESA" && (
        <div className="border border-red-400/40 bg-white p-5 mb-6 text-sm text-red-400">
          This order was cancelled because the M-PESA payment didn't go through. You were not charged.
        </div>
      )}

      <div className="border border-obsidian/10 p-6 bg-white space-y-3 text-sm mb-6">
        <div className="flex justify-between"><span className="text-stone">Status</span><span>{label(order.status)}</span></div>
        <div className="flex justify-between">
          <span className="text-stone">Payment</span>
          <span>{label(order.paymentStatus)} · {order.paymentMethod === "COD" ? "Cash on delivery" : order.paymentMethod === "POCHI" ? "Pochi la Biashara" : "M-PESA"}</span>
        </div>
        <div className="flex justify-between"><span className="text-stone">Fulfilment</span><span>{label(order.fulfilment)}</span></div>
        {order.fulfilment === "DELIVERY" && (
          <div className="flex justify-between gap-6">
            <span className="text-stone">Address</span>
            <span className="text-right">
              {order.deliveryAddress}, {order.town}, {order.county}
              {order.deliveryLocation && (
                <a href={mapsLink(order.deliveryLocation)} target="_blank" rel="noreferrer" className="block text-gold underline">View pin on map</a>
              )}
            </span>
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
              <Link to={`/store/${p.sellerId}`} className="font-medium hover:text-gold">{p.storeName || "Seller"} →</Link>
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
            {p.status === "DELIVERED" && <RateStore part={p} />}
          </div>
        ))}
      </div>
    </section>
  );
}
