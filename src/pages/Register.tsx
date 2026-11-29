import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { registerCustomer } from "@/features/auth/auth-service";
import { BigLogo } from "@/components/Logo";

export default function Register() {
  const nav = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await registerCustomer(form.fullName, form.email, form.password, form.phone);
      nav("/");
    } catch (e: any) { setError(e.message ?? "Registration failed"); }
    finally { setBusy(false); }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <section className="max-w-md mx-auto px-4 md:px-6 py-8 md:py-16">
      <BigLogo />
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">Create account</h1>
      <form onSubmit={submit} className="space-y-4">
        <input required placeholder="Full name" value={form.fullName} onChange={set("fullName")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required type="email" placeholder="Email" value={form.email} onChange={set("email")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required placeholder="Phone (254…)" value={form.phone} onChange={set("phone")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required type="password" placeholder="Password" value={form.password} onChange={set("password")}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy}
          className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60">
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-sm text-stone">
        Have an account? <Link to="/login" className="underline hover:text-champagne">Sign in</Link>
      </p>
    </section>
  );
}