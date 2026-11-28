import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, addDoc, doc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SubscriptionPlan } from "@/types";
import { kes } from "@/lib/utils";

export default function AdminPlans() {
  const [form, setForm] = useState({ name: "", priceKes: "", billingPeriodDays: "30", productLimit: "20" });
  const plans = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, "subscriptionPlans"));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await addDoc(collection(db, "subscriptionPlans"), {
      name: form.name,
      priceKes: Number(form.priceKes),
      billingPeriodDays: Number(form.billingPeriodDays),
      productLimit: Number(form.productLimit),
      enabled: true,
      createdAt: serverTimestamp()
    });
    setForm({ name: "", priceKes: "", billingPeriodDays: "30", productLimit: "20" });
    plans.refetch();
  }

  async function remove(id: string) {
    if (!confirm("Delete this plan?")) return;
    await deleteDoc(doc(db, "subscriptionPlans", id));
    plans.refetch();
  }

  return (
    <section className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">Subscription plans</h1>
      <form onSubmit={create} className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-8">
        <input required placeholder="Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" />
        <input required type="number" min="0" placeholder="Price KES" value={form.priceKes} onChange={e => setForm(f => ({ ...f, priceKes: e.target.value }))}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" />
        <input required type="number" min="1" placeholder="Days" value={form.billingPeriodDays} onChange={e => setForm(f => ({ ...f, billingPeriodDays: e.target.value }))}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" />
        <input required type="number" min="1" placeholder="Product limit" value={form.productLimit} onChange={e => setForm(f => ({ ...f, productLimit: e.target.value }))}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" />
        <button className="col-span-2 md:col-span-4 bg-obsidian text-ivory py-2 text-sm tracking-wide hover:bg-champagne">
          Create plan
        </button>
      </form>

      <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
        {plans.data?.map(p => (
          <div key={p.id} className="flex justify-between items-center py-3">
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-stone">{kes(p.priceKes)} / {p.billingPeriodDays}d · up to {p.productLimit} products</p>
            </div>
            <button onClick={() => remove(p.id)} className="text-sm text-stone hover:text-red-600">Delete</button>
          </div>
        ))}
      </div>
    </section>
  );
}
