import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { compressImage, LIMITS } from "@/lib/images";
import { useAuth } from "@/hooks/useAuth";
import { SellerApplication } from "@/types";
import { C } from "@/lib/collections";
import { api } from "@/lib/api";

const field = "w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne";

export default function SellerRegistration() {
  const { user, profile, loading } = useAuth();
  const [existing, setExisting] = useState<SellerApplication | null | undefined>(undefined);
  const [hasStore, setHasStore] = useState<boolean | undefined>(undefined);
  const [form, setForm] = useState({
    fullName: "", phone: "", storeName: "", storeDescription: "", businessLocation: "", verificationInfo: ""
  });
  const [logo, setLogo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) setForm((f) => ({ ...f, fullName: f.fullName || profile.fullName, phone: f.phone || profile.phone || "" }));
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, C.sellerApplications, user.uid))
      .then((s) => setExisting(s.exists() ? (s.data() as SellerApplication) : null))
      .catch(() => setExisting(null));
    getDoc(doc(db, C.stores, user.uid)).then((s) => setHasStore(s.exists())).catch(() => setHasStore(false));
  }, [user]);

  const isAdmin = profile?.role === "admin";

  if (loading) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!user) {
    return (
      <div className="p-20 text-center text-stone">
        Please <Link to="/login" className="underline">sign in</Link> or{" "}
        <Link to="/register" className="underline">create an account</Link> first.
      </div>
    );
  }
  if (existing === undefined || hasStore === undefined) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (profile?.role === "seller" || (isAdmin && hasStore)) {
    return <div className="p-20 text-center text-stone">You're an approved seller. <Link to="/seller" className="underline">Go to your dashboard</Link>.</div>;
  }
  // Admins skip the review and can always (re)create their own store.
  if (!isAdmin && existing && existing.status !== "REJECTED") {
    return (
      <section className="max-w-md mx-auto px-4 md:px-6 py-8 md:py-16 text-center">
        <h1 className="font-display text-3xl mb-4">Application {existing.status.toLowerCase()}</h1>
        <p className="text-stone">
          {existing.status === "PENDING"
            ? "An administrator is reviewing your application. You'll get seller access as soon as it's approved."
            : "Your seller account is suspended. Please contact AVENZA support."}
        </p>
      </section>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      // The logo is compressed and stored inside the application document.
      const logoUrl = logo ? await compressImage(logo, LIMITS.logo) : "";
      if (isAdmin) {
        await api("admin/applications", {
          action: "selfCreate",
          store: { ...form, logoUrl, email: profile?.email ?? user!.email ?? "" }
        });
        setHasStore(true);
        return;
      }
      await setDoc(doc(db, C.sellerApplications, user!.uid), {
        userId: user!.uid,
        email: profile?.email ?? user!.email ?? "",
        ...form,
        logoUrl,
        status: "PENDING",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setExisting({ status: "PENDING" } as SellerApplication);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-4xl mb-2">{isAdmin ? "Create your store" : "Become a seller"}</h1>
      <p className="text-stone mb-8">
        {isAdmin
          ? "As the admin, your store is created straight away — no review needed. You'll still need an active plan to publish products."
          : "Tell us about your store. An administrator reviews every new store; once approved, you can publish products straight away."}
      </p>
      {existing?.status === "REJECTED" && (
        <p className="text-sm text-red-400 border border-red-400/40 bg-white p-4 mb-6">
          Your previous application was not approved{existing.rejectionReason ? `: ${existing.rejectionReason}` : "."} You can update it and apply again.
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <input required placeholder="Full name" value={form.fullName} onChange={set("fullName")} className={field} />
        <input required placeholder="Phone" value={form.phone} onChange={set("phone")} className={field} />
        <input required placeholder="Store name" value={form.storeName} onChange={set("storeName")} className={field} />
        <textarea required placeholder="Store description" value={form.storeDescription} onChange={set("storeDescription")} rows={3} className={field} />
        <input required placeholder="Business location (town, county)" value={form.businessLocation} onChange={set("businessLocation")} className={field} />
        <input placeholder="Business registration no. or KRA PIN (optional)" value={form.verificationInfo} onChange={set("verificationInfo")} className={field} />
        <label className="block text-sm">
          <span className="block text-stone mb-1">Store logo (optional)</span>
          <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
        </label>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy}
          className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60">
          {busy ? "Submitting…" : isAdmin ? "Create my store" : "Submit application"}
        </button>
      </form>
    </section>
  );
}