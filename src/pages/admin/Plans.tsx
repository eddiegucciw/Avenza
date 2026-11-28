import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, addDoc, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SubscriptionPlan } from "@/types";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";

const empty = { name: "", priceKes: "", billingPeriodDays: "30", productLimit: "" };
const field = "border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne";

export default function AdminPlans() {
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const plans = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, C.subscriptionPlans));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const data = {
      name: form.name.trim(),
      priceKes: Math.round(Number(form.priceKes)),
      billingPeriodDays: Math.round(Number(form.billingPeriodDays)),
      productLimit: Math.max(0, Math.round(Number(form.productLimit || 0))),
      updatedAt: serverTimestamp()
    };
    if (!data.name || data.priceKes < 1 || data.billingPeriodDays < 1) {
      setError("Enter a name, a price of at least KES 1 and a billing period of at least 1 day.");
      return;
    }
    try {
      if (editingId) await updateDoc(doc(db, C.subscriptionPlans, editingId), data);
      else await addDoc(collection(db, C.subscriptionPlans), { ...data, enabled: true, createdAt: serverTimestamp() });
      setForm(empty); setEditingId(null);
      plans.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  }

  async function toggle(p: SubscriptionPlan & { id: string }) {
    await updateDoc(doc(db, C.subscriptionPlans, p.id), { enabled: !p.enabled, updatedAt: serverTimestamp() });
    plans.refetch();
  }

  function edit(p: SubscriptionPlan & { id: string }) {
    setEditingId(p.id);
    setForm({ name: p.name, priceKes: String(p.priceKes), billingPeriodDays: String(p.billingPeriodDays), productLimit: String(p.productLimit ?? "") });
  }

  return (
    <section className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-2">Subscription plans</h1>
      <p className="text-sm text-stone mb-8">Set your own prices. Changes apply to new payments; active subscriptions keep their terms.</p>
      <form onSubmit={save} className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <input required placeholder="Plan name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={field} />
        <input required type="number" min="1" placeholder="Price KES" value={form.priceKes} onChange={(e) => setForm((f) => ({ ...f, priceKes: e.target.value }))} className={field} />
        <input required type="number" min="1" placeholder="Days" value={form.billingPeriodDays} onChange={(e) => setForm((f) => ({ ...f, billingPeriodDays: e.target.value }))} className={field} />
        <input type="number" min="0" placeholder="Product limit (0 = unlimited)" value={form.productLimit} onChange={(e) => setForm((f) => ({ ...f, productLimit: e.target.value }))} className={field} />
        <button className="col-span-2 md:col-span-3 bg-gold text-ink font-semibold rounded-full py-2 text-sm tracking-wide hover:bg-gold-light">
          {editingId ? "Save changes" : "Create plan"}
        </button>
        {editingId && (
          <button type="button" onClick={() => { setEditingId(null); setForm(empty); }} className="border border-obsidian/20 py-2 text-sm">Cancel</button>
        )}
      </form>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

      <div className="divide-y divide-obsidian/10 border-y border-obsidian/10 mt-6">
        {plans.data?.map((p) => (
          <div key={p.id} className="flex justify-between items-center py-3 gap-4">
            <div>
              <p className="font-medium">{p.name} {!p.enabled && <span className="text-xs text-stone">(disabled)</span>}</p>
              <p className="text-sm text-stone">{kes(p.priceKes)} / {p.billingPeriodDays} days · {p.productLimit ? `up to ${p.productLimit}` : "unlimited"} products</p>
            </div>
            <div className="flex gap-3 text-sm">
              <button onClick={() => edit(p)} className="text-stone hover:text-champagne">Edit</button>
              <button onClick={() => toggle(p)} className="text-stone hover:text-champagne">{p.enabled ? "Disable" : "Enable"}</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
