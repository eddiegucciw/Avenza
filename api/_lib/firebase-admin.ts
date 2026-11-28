import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

/** Thrown when the Vercel server settings for Firebase are missing, so the API can say so clearly. */
export class ConfigError extends Error {}

let app: App | null = null;

function getApp(): App {
  if (app) return app;
  const existing = getApps();
  if (existing.length) return (app = existing[0]);

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  // Vercel stores multi-line values with literal "\n" — turn them back into newlines.
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n").replace(/^"|"$/g, "");

  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY"
  ].filter(Boolean);
  if (missing.length) {
    throw new ConfigError(`Server setup incomplete: add ${missing.join(", ")} in Vercel → Settings → Environment Variables, then redeploy.`);
  }
  try {
    return (app = initializeApp({ credential: cert({ projectId: projectId!, clientEmail: clientEmail!, privateKey: privateKey! }) }));
  } catch {
    throw new ConfigError("Server setup problem: FIREBASE_PRIVATE_KEY in Vercel looks wrong. Paste the whole private_key value, including the BEGIN and END lines, then redeploy.");
  }
}

// Connect on first use (not at import), so a missing setting gives a clear error instead of a crash.
function lazy<T extends object>(make: () => T): T {
  let real: T | null = null;
  return new Proxy({} as T, {
    get(_t, prop) {
      real ??= make();
      const v = Reflect.get(real, prop, real);
      return typeof v === "function" ? v.bind(real) : v;
    }
  });
}

export const db: Firestore = lazy(() => getFirestore(getApp()));
export const adminAuth: Auth = lazy(() => getAuth(getApp()));
export { FieldValue, Timestamp };
