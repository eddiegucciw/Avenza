import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Product } from "@/types";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

export default function AdminProducts() {
  const { data: products = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, "products"), where("status", "==", "PENDING_APPROVAL")));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (Product & { id: string })[];
    }
  });

  async function approve(id: string) {
    await updateDoc(doc(db, "products", id), { status: "PUBLISHED" });
    refetch();
  }
  async function reject(id: string) {
    await updateDoc(doc(db, "products", id), { status: "REJECTED" });
    refetch();
  }

  return (
    <section className="max-w-container mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-10">Product moderation</h1>
      {isLoading ? <p className="text-stone">Loading…</p> : products.length === 0 ? (
        <EmptyState title="Nothing to moderate" description="Products pending approval will appear here." />
      ) : (
        <div className="space-y-4">
          {products.map(p => (
            <div key={p.id} className="border border-obsidian/10 p-6 bg-white grid grid-cols-[80px_1fr_auto] gap-4 items-center">
              <div className="w-20 h-24 bg-white overflow-hidden">
                {p.images?.[0]?.url && <img src={p.images[0].url} alt="" className="w-full h-full object-cover" />}
              </div>
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-stone">{kes(p.priceKes)} · {p.categoryId}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => approve(p.id)} className="bg-obsidian text-ivory px-4 py-2 text-sm hover:bg-champagne">Approve</button>
                <button onClick={() => reject(p.id)} className="border border-obsidian/20 px-4 py-2 text-sm hover:border-red-600 hover:text-red-600">Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
