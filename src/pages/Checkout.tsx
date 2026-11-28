import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import { useCartStore } from "@/features/cart/cart-store";
import { useAuth } from "@/hooks/useAuth";
import { kes, normalizePhone } from "@/lib/utils";

export default function Checkout() {
  const { items, subtotal, clear } = useCartStore();
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    customerName: profile?.fullName ?? "",
    phone: profile?.phone ?? "",
    deliveryAddress: "",
    county: "",
    town: "",
    deliveryInstructions: "",
    fulfilment: "DELIVERY" as "DELIVERY" | "PICKUP",
    paymentMethod: "MPESA" as "MPESA" | "COD"
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (items.length === 0) return <div className="p-20 text-center text-stone">Cart is empty.</div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    try {
      const fn = httpsCallable(functions, "createOrder");
      const res: any = await fn({
        items: items.map(i => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })),
        address: {
          customerName: form.customerName,
          phone: normalizePhone(form.phone),
          deliveryAddress: form.deliveryAddress,
          county: form.county,
          town: form.town,
          deliveryInstructions: form.deliveryInstructions
        },
        fulfilment: form.fulfilment,
        paymentMethod: form.paymentMethod
      });

      const { orderId } = res.data;
      clear();

      if (form.paymentMethod === "MPESA") {
        const pay = httpsCallable(functions, "initiateMpesa");
        await pay({ orderId, phone: normalizePhone(form.phone) });
        setMessage("M-PESA prompt sent to your phone. Approve it to complete payment.");
        setTimeout(() => nav(`/account/orders/${orderId}`), 4000);
      } else {
        nav(`/account/orders/${orderId}`);
      }
    } catch (e: any) {
      setError(e?.message ?? "Checkout failed");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value as any }));

  return (
    <section className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">Checkout</h1>
      <form onSubmit={submit} className="space-y-4">
        <input required placeholder="Full name" value={form.customerName} onChange={set("customerName")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Phone (07…)" value={form.phone} onChange={set("phone")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />

        <div className="grid grid-cols-2 gap-3">
          <select value={form.fulfilment} onChange={set("fulfilment")}
            className="border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne">
            <option value="DELIVERY">Delivery</option>
            <option value="PICKUP">Pickup</option>
          </select>
          <select value={form.paymentMethod} onChange={set("paymentMethod")}
            className="border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne">
            <option value="MPESA">M-PESA</option>
            <option value="COD">Cash on delivery</option>
          </select>
        </div>

        {form.fulfilment === "DELIVERY" && (
          <>
            <input required placeholder="Delivery address" value={form.deliveryAddress} onChange={set("deliveryAddress")}
              className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Town" value={form.town} onChange={set("town")}
                className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
              <input required placeholder="County" value={form.county} onChange={set("county")}
                className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
            </div>
            <textarea placeholder="Delivery instructions (optional)" value={form.deliveryInstructions} onChange={set("deliveryInstructions")} rows={2}
              className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
          </>
        )}

        <div className="border border-obsidian/10 p-4 bg-white">
          <div className="flex justify-between text-sm"><span className="text-stone">Subtotal</span><span>{kes(subtotal())}</span></div>
          <div className="flex justify-between text-sm mt-1"><span className="text-stone">Delivery</span><span>Calculated server-side</span></div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-700">{message}</p>}

        <button disabled={busy}
          className="w-full bg-obsidian text-ivory py-3 text-sm tracking-wide hover:bg-champagne transition-colors disabled:opacity-60">
          {busy ? "Placing order…" : "Place order"}
        </button>
      </form>
    </section>
  );
}
