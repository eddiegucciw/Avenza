import { useEffect, useState } from "react";
import { collection, query, where, getDocs, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { slugify } from "@/lib/utils";

export default function SellerStore() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: "", description: "", location: "" });
  const [storeId, setStoreId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const q = query(collection(db, "stores"), where("sellerId", "==", user.uid));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        setStoreId(d.id);
        const data = d.data() as any;
        setForm({ name: data.name, description: data.description, location: data.location });
      }
    })();
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true); setSaved(false);
    const id = storeId ?? user.uid;
    await setDoc(doc(db, "stores", id), {
      storeId: id,
      sellerId: user.uid,
      name: form.name,
      slug: slugify(form.name),
      description: form.description,
      location: form.location,
      fulfilmentMethods: ["DELIVERY", "PICKUP"],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    setStoreId(id);
    setBusy(false);
    setSaved(true);
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <section className="max-w-xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">Your store</h1>
      <form onSubmit={save} className="space-y-4">
        <input required placeholder="Store name" value={form.name} onChange={set("name")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <textarea required placeholder="Description" value={form.description} onChange={set("description")} rows={3}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Location" value={form.location} onChange={set("location")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <button disabled={busy}
          className="w-full bg-obsidian text-ivory py-3 text-sm tracking-wide hover:bg-champagne transition-colors disabled:opacity-60">
          {busy ? "Saving…" : "Save store"}
        </button>
        {saved && <p className="text-sm text-green-700">Saved.</p>}
      </form>
    </section>
  );
}
