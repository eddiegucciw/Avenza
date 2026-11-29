import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { SellerApplication, SubscriptionPlan } from "@/types";
import { EmptyState } from "@/components/EmptyState";
import { MarkPaid } from "@/components/MarkPaid";
import { C } from "@/lib/collections";

const TABS = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;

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
