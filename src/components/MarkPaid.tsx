import { useState } from "react";
import { api } from "@/lib/api";
import { SubscriptionPlan } from "@/types";
import { kes } from "@/lib/utils";

/** Record a plan as paid outside the app (cash, bank, M-PESA to your own number…). */
export function MarkPaid({ sellerId, plans, onDone }: { sellerId: string; plans: (SubscriptionPlan & { id: string })[]; onDone?: () => void }) {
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
      onDone?.();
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
