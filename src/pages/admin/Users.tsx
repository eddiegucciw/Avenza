import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { UserProfile } from "@/types";
import { C } from "@/lib/collections";

export default function AdminUsers() {
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const snap = await getDocs(collection(db, C.users));
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as (UserProfile & { id: string })[];
    }
  });

  async function toggleSuspend(id: string, suspended: boolean) {
    await updateDoc(doc(db, C.users, id), { suspended: !suspended });
    users.refetch();
  }

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Users</h1>
      {users.isLoading ? <p className="text-stone">Loading…</p> : (
        <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {users.data?.map(u => (
            <div key={u.id} className="grid grid-cols-[1fr_120px_120px_100px] gap-4 py-4 items-center text-sm">
              <div>
                <p className="font-medium">{u.fullName || "—"}</p>
                <p className="text-stone">{u.email}</p>
              </div>
              <span className="text-stone">{u.role}</span>
              <span className={u.suspended ? "text-red-400" : "text-green-400"}>
                {u.suspended ? "Suspended" : "Active"}
              </span>
              <button onClick={() => toggleSuspend(u.id, u.suspended)}
                className="border border-obsidian/20 px-3 py-1 hover:border-champagne text-xs">
                {u.suspended ? "Unsuspend" : "Suspend"}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
