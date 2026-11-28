import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { SubscriptionPlan, Subscription } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

export default function SellerSubscription() {
  const { user, profile } = useAuth();
  const plans = useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, "subscriptionPlans"), where("enabled", "==", true)));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });
  const sub = useQuery({
    queryKey: ["subscription", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, "subscriptions"), where("sellerId", "==", user!.uid)));
      return snap.empty ? null : (snap.docs[0].data() as Subscription);
    }
  });

  async function subscribe(planId: string, priceKes: number) {
    if (!user) return;
    const pay = httpsCallable(functions, "initiateMpesa");
    const subDoc = await addDoc(collection(db, "subscriptions"), {
      sellerId: user.uid,
      planId,
      status: "PENDING",
      startedAt: null,
      expiresAt: null,
      createdAt: serverTimestamp()
    });
    try {
      await pay({ subscriptionId: subDoc.id, phone: profile?.phone ?? "", amountKes: priceKes, type: "SUBSCRIPTION" });
      alert("M-PESA prompt sent. Approve to activate.");
    } catch (e: any) {
      alert(e?.message ?? "Payment failed");
    }
  }

  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">Subscription</h1>
      {sub.data && (
        <div className="border border-obsidian/10 p-6 bg-white mb-8">
          <p className="text-sm text-stone">Current status</p>
          <p className="font-medium text-lg">{sub.data.status}</p>
        </div>
      )}
      <h2 className="font-display text-2xl mb-4">Plans</h2>
      {plans.isLoading ? <p className="text-stone">Loading…</p> : plans.data?.length === 0 ? (
        <EmptyState title="No plans available" description="An administrator has not yet configured subscription plans." />
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          {plans.data?.map(p => (
            <div key={p.id} className="border border-obsidian/10 p-6 bg-white">
              <p className="font-display text-2xl mb-2">{p.name}</p>
              <p className="text-sm text-stone mb-1">{kes(p.priceKes)} / {p.billingPeriodDays} days</p>
              <p className="text-sm text-stone mb-4">Up to {p.productLimit} products</p>
              <button onClick={() => subscribe(p.id, p.priceKes)}
                className="w-full bg-obsidian text-ivory py-2 text-sm tracking-wide hover:bg-champagne">
                Subscribe via M-PESA
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
