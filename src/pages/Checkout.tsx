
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

type PaymentMethod = "MPESA" | "COD";
type FulfilmentMethod = "DELIVERY" | "PICKUP";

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
    fulfilment: "DELIVERY" as FulfilmentMethod,
    paymentMethod: "MPESA" as PaymentMethod
  });

  const [pinned, setPinned] = useState<LatLng | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load checkout settings from Firestore.
  const {
    data: settings,
    isLoading: settingsLoading,
    isError: settingsError
  } = useQuery({
    queryKey: ["platformSettings"],
    queryFn: async () => {
      const snapshot = await getDoc(
        doc(db, C.platformSettings, "main")
      );

      if (!snapshot.exists()) {
        throw new Error(
          "Platform payment settings could not be found."
        );
      }

      return snapshot.data() as PlatformSettings;
    },
    staleTime: 60_000,
    retry: 1
  });

  const sellerCount = useMemo(
    () => new Set(items.map((item) => item.sellerId)).size,
    [items]
  );

  const deliveryEstimate =
    form.fulfilment === "DELIVERY"
      ? (settings?.deliveryFeeKes ?? 0) * sellerCount
      : 0;

  const codEnabled = settings?.codEnabled !== false;
  const stkEnabled = settings?.stkEnabled !== false;

  const paymentUnavailable =
    !settingsLoading &&
    (!settings || (!stkEnabled && !codEnabled));

  // Switch to an available payment method if the selected one is disabled.
  useEffect(() => {
    if (!settings) return;

    const selectedMethodAvailable =
      (form.paymentMethod === "MPESA" && stkEnabled) ||
      (form.paymentMethod === "COD" && codEnabled);

    if (!selectedMethodAvailable) {
      setForm((current) => ({
        ...current,
        paymentMethod: stkEnabled ? "MPESA" : "COD"
      }));
    }
  }, [
    settings,
    stkEnabled,
    codEnabled,
    form.paymentMethod
  ]);

  // Prevent checkout with an empty cart.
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

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (busy) return;

    if (settingsLoading) {
      setError(
        "Payment settings are still loading. Please try again."
      );
      return;
    }

    if (settingsError || !settings) {
      setError(
        "Unable to load checkout settings. Please refresh and try again."
      );
      return;
    }

    if (paymentUnavailable) {
      setError("No payment method is currently available.");
      return;
    }

    if (form.paymentMethod === "MPESA" && !stkEnabled) {
      setError("M-PESA payments are currently unavailable.");
      return;
    }

    if (form.paymentMethod === "COD" && !codEnabled) {
      setError("Cash on delivery is currently unavailable.");
      return;
    }

    const normalizedPhone = normalizePhone(form.phone);

    if (!/^254[71]\d{8}$/.test(normalizedPhone)) {
      setError(
        "Enter a valid Kenyan phone number, for example 0712 345 678."
      );
      return;
    }

    if (!form.customerName.trim()) {
      setError("Enter your full name.");
      return;
    }

    if (form.fulfilment === "DELIVERY") {
      if (!pinned) {
        setError(
          "Pin your delivery location on the map so the rider can find you."
        );
        return;
      }

      if (
        !form.deliveryAddress.trim() ||
        !form.town.trim() ||
        !form.county.trim()
      ) {
        setError(
          "Complete your delivery address, town and county."
        );
        return;
      }
    }

    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    setBusy(true);

    try {
      const res = await api<{
        orderId: string;
        mpesa?: boolean;
        checkoutRequestId?: string;
      }>("orders/create", {
        items: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          qty: item.qty
        })),

        customer: {
          name: form.customerName.trim(),
          phone: normalizedPhone,
          address: form.deliveryAddress.trim(),
          county: form.county.trim(),
          town: form.town.trim(),
          instructions: form.deliveryInstructions.trim()
        },

        location:
          form.fulfilment === "DELIVERY" ? pinned : null,

        fulfilment: form.fulfilment,
        paymentMethod: form.paymentMethod
      });

      if (!res?.orderId) {
        throw new Error(
          "The server did not return an order reference. Please contact support before trying again."
        );
      }

      clear();

      nav(`/account/orders/${res.orderId}`, {
        state: {
          justPlaced: true,
          paymentMethod: form.paymentMethod
        }
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Checkout failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  function set<K extends keyof typeof form>(key: K) {
    return (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) => {
      const value = e.target.value as (typeof form)[K];

      setForm((current) => ({
        ...current,
        [key]: value
      }));
    };
  }

  const orderSubtotal = subtotal();
  const orderTotal = orderSubtotal + deliveryEstimate;

  return (
    <section className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">
        Checkout
      </h1>

      <form onSubmit={submit} className="space-y-4">
        <input
          required
          type="text"
          autoComplete="name"
          placeholder="Full name"
          value={form.customerName}
          onChange={set("customerName")}
          className={field}
        />

        <input
          required
          type="tel"
          autoComplete="tel"
          placeholder="Phone (07… / 01…) — used for M-PESA"
          value={form.phone}
          onChange={set("phone")}
          className={field}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              disabled={settingsLoading || paymentUnavailable}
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

        {settingsLoading && (
          <p className="text-sm text-stone">
            Loading payment settings…
          </p>
        )}

        {settingsError && (
          <p className="text-sm text-red-600">
            Checkout settings could not be loaded. Refresh the page and try again.
          </p>
        )}

        {form.fulfilment === "DELIVERY" && (
          <>
            <div className="space-y-2">
              <h2 className="font-medium">
                Delivery location
              </h2>

              <LocationPicker
                value={pinned}
                onChange={setPinned}
              />
            </div>

            <input
              required
              type="text"
              placeholder="Address / building / landmark"
              value={form.deliveryAddress}
              onChange={set("deliveryAddress")}
              className={field}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                type="text"
                placeholder="Town"
                value={form.town}
                onChange={set("town")}
                className={field}
              />

              <input
                required
                type="text"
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

        <div className="border border-obsidian/10 p-4 bg-white text-sm space-y-3">
          <div className="flex justify-between">
            <span className="text-stone">Subtotal</span>
            <span>{kes(orderSubtotal)}</span>
          </div>

          <div className="flex justify-between">
            <span className="text-stone">
              {form.fulfilment === "DELIVERY"
                ? "Delivery fee"
                : "Pickup (free)"}

              {form.fulfilment === "DELIVERY" && sellerCount > 1
                ? ` (${sellerCount} sellers)`
                : ""}
            </span>

            <span>{kes(deliveryEstimate)}</span>
          </div>

          <div className="border-t border-obsidian/10 pt-3 flex justify-between font-semibold text-base">
            <span>Total</span>
            <span>{kes(orderTotal)}</span>
          </div>
        </div>

        {form.paymentMethod === "MPESA" && (
          <div className="border border-obsidian/10 p-4 text-sm">
            <p className="font-medium mb-1">
              Pay securely with M-PESA
            </p>
            <p className="text-stone">
              After placing your order, an M-PESA payment prompt should be sent to the phone number entered above.
            </p>
          </div>
        )}

        {form.paymentMethod === "COD" && (
          <div className="border border-obsidian/10 p-4 text-sm">
            <p className="font-medium mb-1">
              Cash on delivery
            </p>
            <p className="text-stone">
              Pay when your order is delivered, subject to the seller's delivery arrangements.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="border border-red-200 bg-red-50 text-red-700 p-3 text-sm"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={
            busy ||
            settingsLoading ||
            settingsError ||
            paymentUnavailable
          }
          className="w-full bg-obsidian text-white py-4 px-6 font-medium hover:bg-champagne hover:text-obsidian disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {busy
            ? "Placing order…"
            : form.paymentMethod === "MPESA"
              ? "Place order & pay with M-PESA"
              : "Place order"}
        </button>

        <p className="text-xs text-stone text-center">
          By placing your order, you confirm that your contact and delivery details are correct.
        </p>
      </form>
    </section>
  );
}
