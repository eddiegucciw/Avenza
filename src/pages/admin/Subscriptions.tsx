import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Store, SubscriptionPlan } from "@/types";
import { EmptyState } from "@/components/EmptyState";
import { MarkPaid } from "@/components/MarkPaid";
import { C } from "@/lib/collections";

type Row = Store & { id: string; expiresMs: number; paid: boolean };
const day = (ms: number) => new Date(ms).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

/** One place to see which sellers have paid and to activate those who haven't. */
export default function AdminSubscriptions() {
  const [tab, setTab] = useState<"unpaid" | "paid">("unpaid");

  const stores = useQuery({
    queryKey: ["admin-stores"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, C.stores));
      const now = Date.now();
      return snap.docs
        .filter((d) => d.get("isSample") !== true)
        .map((d) => {
          const s = d.data() as Store;
          const expiresMs = s.subscriptionExpiresAt?.toMillis?.() ?? 0;
          return { id: d.id, ...s, expiresMs, paid: s.subscriptionStatus === "ACTIVE" && expiresMs > now } as Row;
        })
        .sort((a, b) => a.expiresMs - b.expiresMs);
    }
  });

  const plans = useQuery({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, C.subscriptionPlans));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (SubscriptionPlan & { id: string })[];
    }
  });

  const all = stores.data ?? [];
  const paid = all.filter((s) => s.paid);
  const unpaid = all.filter((s) => !s.paid);
  const list = tab === "paid" ? paid : unpaid;

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-2">Seller payments</h1>
      <p className="text-sm text-stone mb-6">See who has paid, and activate sellers who paid you by cash, bank or another way.</p>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setTab("unpaid")}
          className={`text-sm px-4 py-2 rounded-full border ${tab === "unpaid" ? "border-gold bg-gold text-ink font-semibold" : "border-obsidian/15"}`}>
          Not paid ({unpaid.length})
        </button>
        <button onClick={() => setTab("paid")}
          className={`text-sm px-4 py-2 rounded-full border ${tab === "paid" ? "border-gold bg-gold text-ink font-semibold" : "border-obsidian/15"}`}>
          Paid ({paid.length})
        </button>
      </div>

      {stores.isLoading ? <p className="text-stone">Loading…</p> : stores.error ? (
        <p className="text-sm text-red-400">{(stores.error as Error).message}</p>
      ) : list.length === 0 ? (
        <EmptyState title={tab === "paid" ? "No paid sellers yet" : "Everyone has paid"}
          description={tab === "paid" ? "Sellers with an active plan appear here." : "Sellers without an active plan appear here."} />
      ) : (
        <div className="space-y-4">
          {list.map((s) => (
            <div key={s.id} className="rounded-2xl border border-obsidian/10 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {s.logoUrl
                    ? <img src={s.logoUrl} alt="" className="w-12 h-12 rounded-full object-cover bg-ivory" />
                    : <div className="w-12 h-12 rounded-full bg-surface-2 grid place-items-center font-display text-gold">{(s.name || "?")[0]}</div>}
                  <div className="min-w-0">
                    <p className="font-display text-lg truncate">{s.name || "Unnamed store"}</p>
                    <p className="text-sm text-stone truncate">{s.location}</p>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-semibold px-3 py-1 rounded-full ${s.paid ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400"}`}>
                  {s.paid ? "Paid" : s.expiresMs ? "Expired" : "Never paid"}
                </span>
              </div>
              <p className="mt-3 text-sm text-stone">
                {s.paid
                  ? `${s.subscriptionPlanName ?? "Plan"} · active until ${day(s.expiresMs)}`
                  : s.expiresMs ? `Last plan ended ${day(s.expiresMs)}` : "No plan yet"}
                {s.suspended ? " · store suspended" : ""}
              </p>
              <MarkPaid sellerId={s.id} plans={plans.data ?? []} onDone={() => stores.refetch()} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
