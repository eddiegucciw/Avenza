import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { login } from "@/features/auth/auth-service";
import { BigLogo } from "@/components/Logo";

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  async function reset() {
    setError(null); setInfo(null);
    if (!email) { setError("Enter your email above first."); return; }
    try {
      await sendPasswordResetEmail(auth, email);
      setInfo("If an account exists for that email, a reset link is on its way.");
    } catch (e: any) { setError(e.message ?? "Could not send reset email"); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await login(email, password); nav("/"); }
    catch (e: any) { setError(e.message ?? "Login failed"); }
    finally { setBusy(false); }
  }

  return (
    <section className="max-w-md mx-auto px-4 md:px-6 py-8 md:py-16">
      <BigLogo />
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-8">Sign in</h1>
      <form onSubmit={submit} className="space-y-4">
        <input required type="email" placeholder="Email" value={email}
          onChange={e => setEmail(e.target.value)}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        <input required type="password" placeholder="Password" value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-champagne" />
        {error && <p className="text-sm text-red-400">{error}</p>}
        {info && <p className="text-sm text-green-400">{info}</p>}
        <button disabled={busy}
          className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <button type="button" onClick={reset} className="mt-4 text-sm text-stone underline hover:text-champagne">
        Forgot password?
      </button>
      <p className="mt-4 text-sm text-stone">
        No account? <Link to="/register" className="underline hover:text-champagne">Create one</Link>
      </p>
    </section>
  );
}