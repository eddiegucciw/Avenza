import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { PlatformSettings } from "@/types";

export default function AdminSettings() {
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [codEnabled, setCodEnabled] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDoc(doc(db, "platformSettings", "main")).then((s) => {
      const d = (s.data() ?? {}) as PlatformSettings;
      setDeliveryFee(String(d.deliveryFeeKes ?? 0));
      setCodEnabled(d.codEnabled !== false);
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null); setError(null);
    const fee = Math.round(Number(deliveryFee));
    if (!Number.isFinite(fee) || fee < 0) { setError("Delivery fee must be 0 or more."); return; }
    try {
      await setDoc(doc(db, "platformSettings", "main"), { deliveryFeeKes: fee, codEnabled, updatedAt: serverTimestamp() }, { merge: true });
      setMsg("Settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  }

  return (
    <section className="max-w-xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl mb-8">Platform settings</h1>
      <form onSubmit={save} className="space-y-5 text-sm">
        <label className="block">
          <span className="block text-stone mb-1">Delivery fee per seller (KES)</span>
          <input type="number" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)}
            className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
          <span className="block text-stone mt-1">Charged once for each seller in a delivery order. Pickup is free.</span>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={codEnabled} onChange={(e) => setCodEnabled(e.target.checked)} />
          Allow cash on delivery
        </label>
        {error && <p className="text-red-600">{error}</p>}
        {msg && <p className="text-green-700">{msg}</p>}
        <button className="w-full bg-obsidian text-ivory py-3 tracking-wide hover:bg-champagne transition-colors">Save settings</button>
      </form>
    </section>
  );
}
