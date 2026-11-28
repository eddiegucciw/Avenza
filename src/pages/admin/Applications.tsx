import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import { SellerApplication } from "@/types";
import { EmptyState } from "@/components/EmptyState";

export default function AdminApplications() {
  const { data: apps = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-apps"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, "sellerApplications"), where("status", "==", "PENDING")));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (SellerApplication & { id: string })[];
    }
  });

  async function approve(appId: string) {
    const fn = httpsCallable(functions, "approveSellerApplication");
    await fn({ appId });
    refetch();
  }
  async function reject(appId: string) {
    const reason = prompt("Rejection reason:") ?? "Not specified";
    await updateDoc(doc(db, "sellerApplications", appId), {
      status: "REJECTED", rejectionReason: reason, updatedAt: serverTimestamp()
    });
    refetch();
  }

  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-10">Seller applications</h1>
      {isLoading ? <p className="text-stone">Loading…</p> : apps.length === 0 ? (
        <EmptyState title="No pending applications" description="Applications submitted by users will appear here." />
      ) : (
        <div className="space-y-4">
          {apps.map(a => (
            <div key={a.id} className="border border-obsidian/10 p-6 bg-white">
              <div className="flex justify-between mb-2">
                <div>
                  <p className="font-medium">{a.storeName}</p>
                  <p className="text-sm text-stone">{a.fullName} · {a.email} · {a.phone}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => approve(a.id)}
                    className="bg-obsidian text-ivory px-4 py-2 text-sm hover:bg-champagne">Approve</button>
                  <button onClick={() => reject(a.id)}
                    className="border border-obsidian/20 px-4 py-2 text-sm hover:border-red-600 hover:text-red-600">Reject</button>
                </div>
              </div>
              <p className="text-sm text-stone">{a.storeDescription}</p>
              <p className="text-sm text-stone mt-1">Location: {a.businessLocation}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
