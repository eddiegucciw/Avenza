import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { api } from "@/lib/api";
import { kes } from "@/lib/utils";
import { C } from "@/lib/collections";
import { EmptyState } from "@/components/EmptyState";

type Claim = {
  id: string; kind: "ORDER" | "SUBSCRIPTION"; amountKes: number; mpesaReceipt: string; phone?: string;
  orderId?: string; sellerId?: string; planId?: string; createdAt?: { toDate?: () => Date };
};

/** Pochi la Biashara payments waiting for the admin to check the M-PESA message and confirm. */
export default function AdminPochi() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const claims = useQuery({
    queryKey: ["pochi-claims"],
    queryFn: async () => {
      // Two equality filters each, so no extra Firestore index is needed.
      const pending = [where("method", "==", "POCHI"), where("status", "==", "PENDING")];
      const [orders, subs] = await Promise.all([
        getDocs(query(collection(db, C.payments), ...pending)),
        getDocs(query(collection(db, C.subscriptionPayments), ...pending))
      ]);
      const list: Claim[] = [
        ...orders.docs.map((d) => ({ id: d.id, kind: "ORDER" as const, ...d.data() }) as Claim),
        ...subs.docs.map((d) => ({ id: d.id, kind: "SUBSCRIPTION" as const, ...d.data() }) as Claim)
      ];
      return list.sort((a, b) => (a.createdAt?.toDate?.().getTime() ?? 0) - (b.createdAt?.toDate?.().getTime() ?? 0));
    }
  });

  async function act(c: Claim, action: "confirm" | "reject") {
    let reason = "";
    if (action === "reject") {
      const r = prompt("Why can't this payment be confirmed? (shown to the customer/seller)", "We couldn't find this M-PESA code.");
      if (r === null) return;
      reason = r;
    } else if (!confirm(`Confirm you received ${kes(c.amountKes)} with M-PESA code ${c.mpesaReceipt}?`)) return;
    setBusy(c.id); setError(null);
    try {
      await api("admin/payments", { paymentId: c.id, kind: c.kind, action, reason });
      await claims.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-2">Pochi payments</h1>
      <p className="text-sm text-stone mb-6">
        Check each code against the M-PESA messages on your Pochi la Biashara line (same amount, same code), then confirm.
        Confirming an order sends it to the seller; confirming a plan activates it. Rejecting cancels the order and returns the stock.
      </p>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}
      {claims.isLoading ? <p className="text-stone">Loading…</p> : !claims.data?.length ? (
        <EmptyState title="Nothing to confirm" description="Pochi payments from customers and sellers appear here." />
      ) : (
        <div className="space-y-3">
          {claims.data.map((c) => (
            <div key={c.id} className="rounded-2xl border border-obsidian/10 bg-white p-5 text-sm">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-display text-xl">{kes(c.amountKes)}</p>
                  <p className="text-stone">
                    {c.kind === "ORDER" ? `Order #${(c.orderId ?? "").slice(-8)}` : "Seller plan payment"}
                    {c.phone ? ` · from ${c.phone}` : ""}
                  </p>
                  <p className="text-stone">{c.createdAt?.toDate?.().toLocaleString() ?? ""}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-stone">M-PESA code</p>
                  <p className="font-mono text-lg tracking-wider">{c.mpesaReceipt}</p>
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button disabled={busy === c.id} onClick={() => act(c, "confirm")} className="btn-gold flex-1 disabled:opacity-50">Confirm payment</button>
                <button disabled={busy === c.id} onClick={() => act(c, "reject")}
                  className="btn-ghost !border-red-400/50 !text-red-400 disabled:opacity-50">Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
