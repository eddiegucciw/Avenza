import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";

export default function SellerRegistration() {
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    storeName: "", storeDescription: "", businessLocation: "", phone: profile?.phone ?? "", fullName: profile?.fullName ?? ""
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!user) return <div className="p-20 text-center text-stone">Please <a href="/login" className="underline">sign in</a> first.</div>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await addDoc(collection(db, "sellerApplications"), {
        userId: user!.uid,
        fullName: form.fullName,
        email: profile?.email ?? user!.email ?? "",
        phone: form.phone,
        storeName: form.storeName,
        storeDescription: form.storeDescription,
        businessLocation: form.businessLocation,
        status: "PENDING",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setDone(true);
      setTimeout(() => nav("/"), 2000);
    } catch (e: any) { setError(e.message ?? "Submission failed"); }
    finally { setBusy(false); }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  if (done) return (
    <section className="max-w-md mx-auto px-6 py-20 text-center">
      <h1 className="font-display text-3xl mb-4">Application submitted</h1>
      <p className="text-stone">An administrator will review your application and notify you.</p>
    </section>
  );

  return (
    <section className="max-w-xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Become a seller</h1>
      <p className="text-stone mb-8">Tell us about your store. An admin reviews every application.</p>
      <form onSubmit={submit} className="space-y-4">
        <input required placeholder="Full name" value={form.fullName} onChange={set("fullName")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Phone" value={form.phone} onChange={set("phone")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Store name" value={form.storeName} onChange={set("storeName")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <textarea required placeholder="Store description" value={form.storeDescription} onChange={set("storeDescription")} rows={3}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Business location (town, county)" value={form.businessLocation} onChange={set("businessLocation")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy}
          className="w-full bg-obsidian text-ivory py-3 text-sm tracking-wide hover:bg-champagne transition-colors disabled:opacity-60">
          {busy ? "Submitting…" : "Submit application"}
        </button>
      </form>
    </section>
  );
}
