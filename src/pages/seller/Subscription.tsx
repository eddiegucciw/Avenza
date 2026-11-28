import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, doc, getDocs, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Store, Subscription, SubscriptionPlan } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { C } from "@/lib/collections";

export default function SellerSubscription() {
  const { user, profile } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [history, setHistory] = useState<(Subscription & { id: string })[]>([]);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plans = useQuery({
    queryKey: ["plans-enabled"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, C.subscriptionPlans), where("enabled", "==", true)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });

  useEffect(() => {
    if (!user) return;
    const off1 = onSnapshot(doc(db, C.stores, user.uid), (s) => setStore(s.exists() ? (s.data() as Store) : null));
    const off2 = onSnapshot(
      query(collection(db, C.subscriptions), where("sellerId", "==", user.uid), orderBy("createdAt", "desc")),
      (snap) => setHistory(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Subscription & { id: string }))
    );
    return () => { off1(); off2(); };
  }, [user]);

  const expiresMs = store?.subscriptionExpiresAt?.toMillis?.() ?? 0;
  const active = store?.subscriptionStatus === "ACTIVE" && expiresMs > Date.now();
  const pending = history.find((h) => h.status === "PENDING");

  async function subscribe(planId: string) {
    setBusy(planId); setError(null); setMsg(null);
    try {
      await api("subscriptions/start", { planId, phone });
      setMsg("Check your phone and enter your M-PESA PIN. Your plan activates as soon as payment is confirmed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start payment.");
    } finally {
      setBusy(null);
    }
  }

  async function check(subscriptionId: string) {
    setBusy(subscriptionId); setError(null);
    try {
      const r = await api<{ status: string; message?: string }>("payments/check", { subscriptionId });
      setMsg(r.status === "PENDING" ? r.message ?? "Still waiting for M-PESA." : `Payment ${r.status.toLowerCase()}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check payment.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-6">Subscription</h1>

      <div className="border border-obsidian/10 bg-white p-6 mb-8 text-sm">
        {active ? (
          <p>
            <span className="text-green-400 font-medium">Active</span> — {store?.subscriptionPlanName} until{" "}
            {new Date(expiresMs).toLocaleDateString()}. You can list up to {store?.productLimit || "unlimited"} products.
          </p>
        ) : expiresMs ? (
          <p><span className="text-red-400 font-medium">Expired</span> on {new Date(expiresMs).toLocaleDateString()}. Renew to publish products and receive new orders.</p>
        ) : (
          <p className="text-stone">No active plan. Subscribe to publish products and receive orders.</p>
        )}
        {pending && (
          <div className="mt-3 flex items-center gap-3">
            <span className="text-stone">A {pending.planName} payment is waiting for M-PESA.</span>
            <button onClick={() => check(pending.id)} disabled={busy === pending.id}
              className="border border-obsidian/20 px-3 py-1 hover:border-champagne disabled:opacity-50">
              {busy === pending.id ? "Checking…" : "Check status"}
            </button>
          </div>
        )}
      </div>

      <label className="block text-sm mb-6">
        <span className="block text-stone mb-1">M-PESA number to pay from</span>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678"
          className="w-full md:w-80 border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
      </label>

      {msg && <p className="text-sm text-green-400 mb-4">{msg}</p>}
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

      {plans.isLoading ? <p className="text-stone">Loading plans…</p> : !plans.data?.length ? (
        <EmptyState title="No plans available yet" description="AVENZA hasn't published seller plans yet. Please check back soon." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4 mb-12">
          {plans.data.map((p) => (
            <div key={p.id} className="border border-obsidian/10 bg-white p-6">
              <p className="font-display text-2xl">{p.name}</p>
              <p className="text-lg mt-1">{kes(p.priceKes)} <span className="text-sm text-stone">/ {p.billingPeriodDays} days</span></p>
              <p className="text-sm text-stone mt-2">Up to {p.productLimit || "unlimited"} published products</p>
              <button onClick={() => subscribe(p.id)} disabled={!!busy || !phone}
                className="mt-5 w-full bg-gold text-ink font-semibold rounded-full py-2.5 text-sm hover:bg-gold-light transition-colors disabled:opacity-50">
                {busy === p.id ? "Sending prompt…" : active ? "Renew / extend" : "Pay with M-PESA"}
              </button>
            </div>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <>
          <h2 className="font-display text-2xl mb-4">History</h2>
          <div className="divide-y divide-obsidian/10 border-y border-obsidian/10 text-sm">
            {history.map((h) => (
              <div key={h.id} className="flex justify-between py-3">
                <span>{h.planName} · {kes(h.priceKes)}</span>
                <span className="text-stone">
                  {h.status.replaceAll("_", " ").toLowerCase()}
                  {h.expiresAt ? ` · until ${h.expiresAt.toDate().toLocaleDateString()}` : ""}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
