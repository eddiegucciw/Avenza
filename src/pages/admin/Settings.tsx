import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { PlatformSettings } from "@/types";
import { api } from "@/lib/api";
import { C } from "@/lib/collections";

export default function AdminSettings() {
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [codEnabled, setCodEnabled] = useState(true);
  const [stkEnabled, setStkEnabled] = useState(true);
  const [pochiNumber, setPochiNumber] = useState("");
  const [pochiName, setPochiName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleMsg, setSampleMsg] = useState<string | null>(null);

  async function sample(action: "seed" | "remove") {
    if (action === "remove" && !confirm("Remove all sample products and the sample store? Real data is not touched.")) return;
    setSampleBusy(true); setSampleMsg(null);
    try {
      const r = await api<{ count: number }>("admin/sample-data", { action });
      setSampleMsg(action === "seed" ? `Loaded ${r.count} sample products.` : `Removed ${r.count} sample products.`);
    } catch (e) {
      setSampleMsg(e instanceof Error ? e.message : "Failed.");
    } finally {
      setSampleBusy(false);
    }
  }

  useEffect(() => {
    getDoc(doc(db, C.platformSettings, "main")).then((s) => {
      const d = (s.data() ?? {}) as PlatformSettings;
      setDeliveryFee(String(d.deliveryFeeKes ?? 0));
      setCodEnabled(d.codEnabled !== false);
      setStkEnabled(d.stkEnabled !== false);
      setPochiNumber(d.pochiNumber ?? "");
      setPochiName(d.pochiName ?? "");
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null); setError(null);
    const fee = Math.round(Number(deliveryFee));
    if (!Number.isFinite(fee) || fee < 0) { setError("Delivery fee must be 0 or more."); return; }
    const pochi = pochiNumber.replace(/\s/g, "");
    if (pochi && !/^(0|254|\+254)?[17]\d{8}$/.test(pochi)) { setError("Enter the Pochi la Biashara number like 0712 345 678."); return; }
    try {
      await setDoc(doc(db, C.platformSettings, "main"), {
        deliveryFeeKes: fee, codEnabled, stkEnabled,
        pochiNumber: pochi, pochiName: pochiName.trim().slice(0, 60), updatedAt: serverTimestamp()
      }, { merge: true });
      setMsg("Settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  }

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">Platform settings</h1>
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
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={stkEnabled} onChange={(e) => setStkEnabled(e.target.checked)} />
          Automatic M-PESA prompt (needs a Paybill or Till on Daraja)
        </label>
        <div className="rounded-2xl border border-obsidian/10 bg-white p-4 space-y-3">
          <p className="font-medium">Pochi la Biashara</p>
          <p className="text-stone">Customers and sellers send money to this number and enter the M-PESA code. You confirm each payment in Admin → Pochi payments. Leave empty to turn it off.</p>
          <input value={pochiNumber} onChange={(e) => setPochiNumber(e.target.value)} placeholder="Pochi number, e.g. 0712 345 678" inputMode="tel"
            className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
          <input value={pochiName} onChange={(e) => setPochiName(e.target.value)} placeholder="Name customers will see on M-PESA (optional)"
            className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        </div>
        {error && <p className="text-red-400">{error}</p>}
        {msg && <p className="text-green-400">{msg}</p>}
        <button className="w-full bg-gold text-ink font-semibold rounded-full py-3 tracking-wide hover:bg-gold-light transition-colors">Save settings</button>
      </form>

      <div className="mt-12 rounded-2xl border border-obsidian/10 bg-white p-5 text-sm">
        <h2 className="font-display text-xl mb-2">Sample data</h2>
        <p className="text-stone mb-4">
          Loads 10 sample products from a sample store so the shop doesn't look empty at launch.
          Each one is marked as sample, so you can remove them all at once later without touching real data.
        </p>
        <div className="flex flex-wrap gap-3">
          <button disabled={sampleBusy} onClick={() => sample("seed")} className="btn-gold disabled:opacity-50">Load sample data</button>
          <button disabled={sampleBusy} onClick={() => sample("remove")} className="btn-ghost !border-red-400/50 !text-red-400 disabled:opacity-50">Remove all sample data</button>
        </div>
        {sampleMsg && <p className="mt-3 text-stone">{sampleMsg}</p>}
      </div>
    </section>
  );
}
