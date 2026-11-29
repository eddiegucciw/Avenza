import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { SellerApplication, SubscriptionPlan } from "@/types";
import { EmptyState } from "@/components/EmptyState";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";

const TABS = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;

/** Record a plan as paid outside the app (cash, bank, M-PESA to your own number…). */
function MarkPaid({ sellerId, plans }: { sellerId: string; plans: (SubscriptionPlan & { id: string })[] }) {
  const [planId, setPlanId] = useState("");
  const [periods, setPeriods] = useState("1");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    const plan = plans.find((p) => p.id === planId);
    if (!plan) { setMsg("Choose a plan."); return; }
    const n = Math.max(1, Number(periods) || 1);
    const note = prompt(`Mark ${n} × ${plan.name} as paid? Add a note (e.g. "Cash, ref ABC123"):`, "");
    if (note === null) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ expiresAt: number }>("admin/mark-paid", { sellerId, planId, periods: n, note });
      setMsg(`Paid — active until ${new Date(r.expiresAt).toLocaleDateString()}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!plans.length) return <p className="text-xs text-stone">Create a plan in Admin → Plans to mark sellers as paid.</p>;
  return (
    <div className="mt-4 rounded-xl border border-obsidian/10 bg-ivory p-3 text-sm">
      <p className="font-medium mb-2">Mark subscription as paid</p>
      <div className="flex flex-wrap gap-2">
        <select value={planId} onChange={(e) => setPlanId(e.target.value)}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne">
          <option value="">Choose plan…</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {kes(p.priceKes)} / {p.billingPeriodDays} days</option>)}
        </select>
        <select value={periods} onChange={(e) => setPeriods(e.target.value)}
          className="border border-obsidian/15 bg-white px-3 py-2 outline-none focus:border-champagne" aria-label="How many periods">
          {[1, 2, 3, 6, 12].map((n) => <option key={n} value={n}>× {n}</option>)}
        </select>
        <button disabled={busy} onClick={save} className="btn-gold disabled:opacity-50">{busy ? "Saving…" : "Mark as paid"}</button>
      </div>
      {msg && <p className="mt-2 text-stone">{msg}</p>}
    </div>
  );
}

export default function AdminApplications() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("PENDING");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apps = useQuery({
    queryKey: ["admin-applications", tab],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, C.sellerApplications), where("status", "==", tab)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SellerApplication & { id: string })[];
    }
  });

  const plans = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, C.subscriptionPlans));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });

  async function act(id: string, action: "approve" | "reject" | "suspend" | "reinstate") {
    let reason = "";
    if (action === "reject" || action === "suspend") {
      const r = prompt(action === "reject" ? "Reason for rejection (shown to the applicant):" : "Reason for suspension:");
      if (r === null) return;
      reason = r;
    }
    setBusy(id); setError(null);
    try {
      await api("admin/applications", { applicationId: id, action, reason });
      await apps.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  const btn = "text-sm border px-4 py-2 disabled:opacity-50";

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-6">Seller applications</h1>
      <div className="flex gap-2 mb-8 flex-wrap">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`text-sm px-4 py-2 border ${tab === t ? "border-champagne bg-champagne text-white" : "border-obsidian/15"}`}>
            {t.toLowerCase()}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
      {apps.isLoading ? <p className="text-stone">Loading…</p> : !apps.data?.length ? (
        <EmptyState title={`No ${tab.toLowerCase()} applications`} description="Applications will appear here." />
      ) : (
        <div className="space-y-4">
          {apps.data.map((a) => (
            <div key={a.id} className="border border-obsidian/10 p-6 bg-white flex flex-col md:flex-row gap-6">
              {a.logoUrl && <img src={a.logoUrl} alt="" className="w-20 h-20 object-cover bg-ivory" />}
              <div className="flex-1 text-sm">
                <p className="font-display text-2xl mb-1">{a.storeName}</p>
                <p>{a.fullName} · {a.email} · {a.phone}</p>
                <p className="text-stone">{a.businessLocation}</p>
                {a.verificationInfo && <p className="text-stone">Verification: {a.verificationInfo}</p>}
                <p className="mt-3">{a.storeDescription}</p>
                {a.rejectionReason && <p className="mt-2 text-red-400">Reason: {a.rejectionReason}</p>}
                {a.status === "APPROVED" && <MarkPaid sellerId={a.userId} plans={plans.data ?? []} />}
              </div>
              <div className="flex md:flex-col gap-2">
                {a.status === "PENDING" && (
                  <>
                    <button disabled={busy === a.id} onClick={() => act(a.id, "approve")}
                      className={`${btn} bg-gold text-ink font-semibold rounded-full border-obsidian hover:bg-gold-light`}>Approve</button>
                    <button disabled={busy === a.id} onClick={() => act(a.id, "reject")}
                      className={`${btn} border-obsidian/20 hover:border-red-500`}>Reject</button>
                  </>
                )}
                {a.status === "APPROVED" && (
                  <button disabled={busy === a.id} onClick={() => act(a.id, "suspend")}
                    className={`${btn} border-red-400/40 text-red-400 hover:border-red-500`}>Suspend seller</button>
                )}
                {a.status === "SUSPENDED" && (
                  <button disabled={busy === a.id} onClick={() => act(a.id, "reinstate")}
                    className={`${btn} border-obsidian/20 hover:border-champagne`}>Reinstate</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
