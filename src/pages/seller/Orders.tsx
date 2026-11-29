import { useEffect, useState } from "react";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { SellerOrder } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";
import { mapsLink } from "@/lib/utils";

const label = (s: string) => s.replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Mirrors the server's rules so we only show buttons that will work. */
function actionsFor(o: SellerOrder): { action: string; text: string }[] {
  const out: { action: string; text: string }[] = [];
  switch (o.status) {
    case "CONFIRMED":
      out.push({ action: "PROCESSING", text: "Accept order" }, { action: "CANCELLED", text: "Reject" });
      break;
    case "PROCESSING":
      if (o.fulfilment === "PICKUP") out.push({ action: "READY_FOR_PICKUP", text: "Ready for pickup" });
      else out.push({ action: "SHIPPED", text: "Mark shipped" });
      out.push({ action: "CANCELLED", text: "Cancel" });
      break;
    case "READY_FOR_PICKUP":
      out.push({ action: "DELIVERED", text: "Collected by customer" });
      break;
    case "SHIPPED":
      out.push({ action: "OUT_FOR_DELIVERY", text: "Out for delivery" }, { action: "DELIVERED", text: "Mark delivered" });
      break;
    case "OUT_FOR_DELIVERY":
      out.push({ action: "DELIVERED", text: "Mark delivered" });
      break;
  }
  if (o.paymentMethod === "COD" && o.status === "DELIVERED" && o.paymentStatus !== "PAID") {
    out.push({ action: "MARK_PAID", text: "Cash received" });
  }
  return out;
}

export default function SellerOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<(SellerOrder & { id: string })[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, C.sellerOrders), where("sellerId", "==", user.uid), orderBy("createdAt", "desc"));
    return onSnapshot(q,
      (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SellerOrder & { id: string })),
      (e) => { setError(e.message); setOrders([]); });
  }, [user]);

  async function run(id: string, action: string) {
    if ((action === "CANCELLED") && !confirm("Cancel this order? The stock will be returned to your inventory.")) return;
    setBusyId(id); setError(null);
    try {
      await api("seller/order-status", { sellerOrderId: id, action });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Orders</h1>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
      {orders === null ? <p className="text-stone">Loading…</p> : orders.length === 0 ? (
        <EmptyState title="No orders yet" description="When a customer buys your products, their orders appear here." />
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="border border-obsidian/10 p-6 bg-white">
              <div className="flex flex-wrap justify-between gap-2 mb-3">
                <div>
                  <p className="font-medium">Order #{o.orderId.slice(-8)}</p>
                  <p className="text-xs text-stone">{o.createdAt?.toDate?.().toLocaleString?.() ?? "—"}</p>
                </div>
                <div className="text-sm text-right">
                  <p>{label(o.status)}</p>
                  <p className="text-stone">
                    {o.paymentMethod === "COD" ? "Cash on delivery" : o.paymentMethod === "POCHI" ? "Pochi la Biashara" : "M-PESA"} · {label(o.paymentStatus)}
                    {o.refundDue ? " · refund due" : ""}
                  </p>
                </div>
              </div>

              <div className="text-sm text-stone mb-3">
                {o.items.map((i) => <div key={i.variantId}>{i.name} · {i.size} · {i.colour} × {i.qty}</div>)}
              </div>

              {o.status !== "PENDING_PAYMENT" && (
                <div className="text-sm bg-ivory p-3 mb-3">
                  <p>{o.customerName} · {o.phone}</p>
                  <p className="text-stone">
                    {o.fulfilment === "DELIVERY"
                      ? `Deliver to: ${o.deliveryAddress}, ${o.town}, ${o.county}`
                      : `Customer will pick up${o.pickupAddress ? ` at ${o.pickupAddress}` : ""}`}
                  </p>
                  {o.deliveryInstructions && <p className="text-stone">Note: {o.deliveryInstructions}</p>}
                  {o.fulfilment === "DELIVERY" && o.deliveryLocation && (
                    <a href={mapsLink(o.deliveryLocation)} target="_blank" rel="noreferrer" className="inline-block mt-1 text-gold underline">
                      Open delivery pin in Maps
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap justify-between items-center gap-3">
                <span className="font-medium">{kes(o.totalKes)}</span>
                <div className="flex flex-wrap gap-2">
                  {o.status === "PENDING_PAYMENT" && <span className="text-sm text-stone">Waiting for customer payment</span>}
                  {actionsFor(o).map((a) => (
                    <button key={a.action} disabled={busyId === o.id} onClick={() => run(o.id, a.action)}
                      className={`text-sm border px-3 py-1.5 disabled:opacity-50 ${a.action === "CANCELLED"
                        ? "border-red-400/40 text-red-400 hover:border-red-500"
                        : "border-obsidian/20 hover:border-champagne"}`}>
                      {a.text}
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
