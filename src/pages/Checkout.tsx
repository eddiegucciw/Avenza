
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useCartStore } from "@/features/cart/cart-store";
import { useAuth } from "@/hooks/useAuth";
import { kes, normalizePhone } from "@/lib/utils";
import { PlatformSettings } from "@/types";
import { C } from "@/lib/collections";
import { LocationPicker, LatLng } from "@/components/LocationPicker";

const field =
  "w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne";

export default function Checkout() {
  const { items, subtotal, clear } = useCartStore();
  const { profile } = useAuth();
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

  const [pinned, setPinned] = useState<LatLng | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["platformSettings"],
    queryFn: async () =>
      ((await getDoc(doc(db, C.platformSettings, "main"))).data() ??
        {}) as PlatformSettings
  });

  const sellerCount = useMemo(
    () => new Set(items.map((i) => i.sellerId)).size,
    [items]
  );

  const deliveryEstimate =
    form.fulfilment === "DELIVERY"
      ? (settings?.deliveryFeeKes ?? 0) * sellerCount
      : 0;

  const codEnabled = settings?.codEnabled !== false;
  const stkEnabled = settings?.stkEnabled !== false;

  useEffect(() => {
    if (!settings) return;

    const available = (method: string) =>
      (method === "MPESA" && stkEnabled) ||
      (method === "COD" && codEnabled);

    if (!available(form.paymentMethod)) {
      const next = stkEnabled ? "MPESA" : "COD";
      setForm((current) => ({
        ...current,
        paymentMethod: next
      }));
    }
  }, [settings, stkEnabled, codEnabled, form.paymentMethod]);

  if (items.length === 0) {
    return (
      <div className="p-20 text-center text-stone">
        Your cart is empty.{" "}
        <Link
          to="/shop"
          className="underline hover:text-champagne"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (settingsLoading || !settings) {
      setError("Payment settings are still loading. Please try again.");
      return;
    }

    if (
      form.paymentMethod === "MPESA" &&
      !stkEnabled
    ) {
      setError("M-PESA payments are currently unavailable.");
      return;
    }

    if (
      form.paymentMethod === "COD" &&
      !codEnabled
    ) {
      setError("Cash on delivery is currently unavailable.");
      return;
    }

    if (!/^254[71]\d{8}$/.test(normalizePhone(form.phone))) {
      setError(
        "Enter a valid Kenyan phone number, e.g. 0712 345 678."
      );
      return;
    }

    if (form.fulfilment === "DELIVERY" && !pinned) {
      setError(
        "Pin your delivery location on the map so the rider can find you."
      );
      return;
    }

    setBusy(true);

    try {
      const res = await api<{ orderId: string; mpesa?: boolean }>(
        "orders/create",
        {
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            qty: i.qty
          })),

          customer: {
            name: form.customerName,
            phone: form.phone,
            address: form.deliveryAddress,
            county: form.county,
            town: form.town,
            instructions: form.deliveryInstructions
          },

          location:
            form.fulfilment === "DELIVERY" ? pinned : null,

          fulfilment: form.fulfilment,
          paymentMethod: form.paymentMethod
        }
      );

      clear();

      nav(`/account/orders/${res.orderId}`, {
        state: { justPlaced: true }
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Checkout failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  const set = (
    k: keyof typeof form
  ) => (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setForm((f) => ({
      ...f,
      [k]: e.target.value
    }));
  };

  return (
    <section className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">
        Checkout
      </h1>

      <form onSubmit={submit} className="space-y-4">
        <input
          required
          placeholder="Full name"
          value={form.customerName}
          onChange={set("customerName")}
          className={field}
        />

        <input
          required
          placeholder="Phone (07… / 01…) — used for M-PESA"
          value={form.phone}
          onChange={set("phone")}
          className={field}
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="block text-stone mb-1">
              Fulfilment
            </span>

            <select
              value={form.fulfilment}
              onChange={set("fulfilment")}
              className={field}
            >
              <option value="DELIVERY">Delivery</option>
              <option value="PICKUP">Pickup from seller</option>
            </select>
          </label>

          <label className="text-sm">
            <span className="block text-stone mb-1">
              Payment
            </span>

            <select
              value={form.paymentMethod}
              onChange={set("paymentMethod")}
              className={field}
              disabled={settingsLoading}
            >
              {stkEnabled && (
                <option value="MPESA">
                  M-PESA (prompt on phone)
                </option>
              )}

              {codEnabled && (
                <option value="COD">
                  Cash on delivery
                </option>
              )}
            </select>
          </label>
        </div>

        {form.fulfilment === "DELIVERY" && (
          <>
            <LocationPicker
              value={pinned}
              onChange={setPinned}
            />

            <input
              required
              placeholder="Address / building / landmark"
              value={form.deliveryAddress}
              onChange={set("deliveryAddress")}
              className={field}
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Town"
                value={form.town}
                onChange={set("town")}
                className={field}
              />

              <input
                required
                placeholder="County"
                value={form.county}
                onChange={set("county")}
                className={field}
              />
            </div>

            <textarea
              placeholder="Delivery instructions (optional)"
              value={form.deliveryInstructions}
              onChange={set("deliveryInstructions")}
              rows={2}
              className={field}
            />
          </>
        )}

        <div className="border border-obsidian/10 p-4 bg-white text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-stone">Subtotal</span>
            <span>{kes(subtotal())}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-stone">
              {form.fulfilment === "DELIVERY"
                ? "Delivery fee"
                : "Pickup (free)"}
              {form.fulfilment === "DELIVERY" &&
              sellerCount > 1
                ? ` (${sellerCount} sellers)`
                : ""}
            </span>

            <span>{kes(deliveryEstimate)}</span>
          </div>

          <div className="flex justify-between font-medium pt-2 border-t border-obsidian/10">
            <span>Estimated total</span>
            <span>{kes(subtotal() + deliveryEstimate)}</span>
          </div>

          <p className="text-xs text-stone pt-1">
            {form.fulfilment === "DELIVERY"
              ? "The delivery fee is paid together with your order. "
              : ""}
            Final prices and stock are confirmed by our server
            when you place the order.
          </p>
        </div>

        {form.paymentMethod === "MPESA" && (
          <p className="text-sm text-stone">
            You'll receive an M-PESA payment prompt on your
            phone. Enter your M-PESA PIN to authorize payment.
            Your order will be confirmed after payment verification.
          </p>
        )}

        {form.paymentMethod === "COD" && (
          <p className="text-sm text-stone">
            Pay the seller or delivery agent when your order
            arrives.
          </p>
        )}

        {error && (
          <p className="text-sm text-red-400">{error}</p>
        )}

        <button
          type="submit"
          disabled={
            busy ||
            settingsLoading ||
            (!stkEnabled && !codEnabled)
          }
          className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60"
        >
          {busy
            ? "Placing order…"
            : form.paymentMethod === "MPESA"
              ? "Place order & pay 
