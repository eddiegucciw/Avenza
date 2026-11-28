import { auth } from "./firebase";

/** Calls one of our Vercel API routes (/api/...) with the signed-in user's Firebase ID token. */
export async function api<T = Record<string, unknown>>(path: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });
  let data: unknown = null;
  try { data = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error;
    throw new Error(msg ?? `Request failed (${res.status}). Please try again.`);
  }
  return data as T;
}
