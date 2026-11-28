import { useEffect, useState } from "react";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { compressImage, LIMITS } from "@/lib/images";
import { useAuth } from "@/hooks/useAuth";
import { slugify } from "@/lib/utils";
import { Store } from "@/types";
import { C } from "@/lib/collections";

type Method = Store["fulfilmentMethods"][number];
const METHODS: { id: Method; label: string }[] = [
  { id: "DELIVERY", label: "Customer delivery" },
  { id: "PICKUP", label: "Pickup from my location" },
  { id: "SELLER_DELIVERY", label: "I arrange delivery myself" }
];
const field = "w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne";

export default function SellerStore() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null | undefined>(undefined);
  const [form, setForm] = useState({ name: "", description: "", location: "", pickupAddress: "", logoUrl: "", coverUrl: "" });
  const [methods, setMethods] = useState<Method[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, C.stores, user.uid)).then((s) => {
      if (!s.exists()) { setStore(null); return; }
      const d = s.data() as Store;
      setStore(d);
      setForm({
        name: d.name ?? "", description: d.description ?? "", location: d.location ?? "",
        pickupAddress: d.pickupAddress ?? "", logoUrl: d.logoUrl ?? "", coverUrl: d.coverUrl ?? ""
      });
      setMethods(d.fulfilmentMethods ?? []);
    });
  }, [user]);

  async function upload(kind: "logoUrl" | "coverUrl", file: File | undefined) {
    if (!file || !user) return;
    setBusy(true); setError(null);
    try {
      // Saved as a compressed image inside the store document in Firestore.
      const data = await compressImage(file, kind === "logoUrl" ? LIMITS.logo : LIMITS.storeCover);
      setForm((f) => ({ ...f, [kind]: data }));
      setMsg("Image ready — press Save store to keep it.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (methods.length === 0) { setError("Choose at least one fulfilment method."); return; }
    setBusy(true); setMsg(null); setError(null);
    try {
      await updateDoc(doc(db, C.stores, user.uid), {
        ...form, slug: slugify(form.name), fulfilmentMethods: methods, updatedAt: serverTimestamp()
      });
      setMsg("Store saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  if (store === undefined) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (store === null) {
    return <div className="p-20 text-center text-stone">Your store is created automatically when an administrator approves your application.</div>;
  }

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">Your store</h1>
      <form onSubmit={save} className="space-y-4">
        <input required placeholder="Store name" value={form.name} onChange={set("name")} className={field} />
        <textarea required placeholder="Description" value={form.description} onChange={set("description")} rows={3} className={field} />
        <input required placeholder="Location (town, county)" value={form.location} onChange={set("location")} className={field} />

        <div className="grid grid-cols-2 gap-4 text-sm">
          <label>
            <span className="block text-stone mb-1">Logo</span>
            <div className="aspect-square bg-white border border-obsidian/10 mb-2 overflow-hidden">
              {form.logoUrl && <img src={form.logoUrl} alt="Logo" className="w-full h-full object-cover" />}
            </div>
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload("logoUrl", e.target.files?.[0])} />
          </label>
          <label>
            <span className="block text-stone mb-1">Cover image</span>
            <div className="aspect-square bg-white border border-obsidian/10 mb-2 overflow-hidden">
              {form.coverUrl && <img src={form.coverUrl} alt="Cover" className="w-full h-full object-cover" />}
            </div>
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload("coverUrl", e.target.files?.[0])} />
          </label>
        </div>

        <fieldset className="border border-obsidian/10 bg-white p-4 text-sm space-y-2">
          <legend className="px-1 text-stone">Fulfilment methods you offer</legend>
          {METHODS.map((m) => (
            <label key={m.id} className="flex items-center gap-2">
              <input type="checkbox" checked={methods.includes(m.id)}
                onChange={(e) => setMethods((ms) => e.target.checked ? [...ms, m.id] : ms.filter((x) => x !== m.id))} />
              {m.label}
            </label>
          ))}
        </fieldset>
        {methods.includes("PICKUP") && (
          <input placeholder="Pickup address shown to customers" value={form.pickupAddress} onChange={set("pickupAddress")} className={field} />
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}
        {msg && <p className="text-sm text-green-400">{msg}</p>}
        <button disabled={busy}
          className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60">
          {busy ? "Saving…" : "Save store"}
        </button>
      </form>
    </section>
  );
}
