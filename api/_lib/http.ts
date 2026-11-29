import type { VercelRequest, VercelResponse } from "@vercel/node";
import { adminAuth, ConfigError, db, FieldValue } from "./firebase-admin.js";
import { C } from "./collections.js";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Json = Record<string, unknown>;

export function readBody(req: VercelRequest): Json {
  if (req.body && typeof req.body === "object") return req.body as Json;
  if (typeof req.body === "string" && req.body.length) {
    try { return JSON.parse(req.body) as Json; } catch { throw new HttpError(400, "Invalid request body."); }
  }
  return {};
}

export async function requireUser(req: VercelRequest): Promise<string> {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Please sign in to continue.");
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch (e) {
    if (e instanceof ConfigError) throw e;
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }
}

export async function getProfile(uid: string): Promise<Json | null> {
  const snap = await db.doc(`${C.users}/${uid}`).get();
  return snap.exists ? (snap.data() as Json) : null;
}

/** Verifies the caller and checks their role from the server-controlled users document. */
export async function requireRole(req: VercelRequest, role: "admin" | "seller") {
  const uid = await requireUser(req);
  const profile = await getProfile(uid);
  if (!profile) throw new HttpError(403, "Your account profile is missing.");
  if (profile.suspended === true) throw new HttpError(403, "Your account is suspended.");
  // An admin can also run their own store, so admins pass seller checks too.
  const ok = profile.role === role || (role === "seller" && profile.role === "admin");
  if (!ok) {
    throw new HttpError(403, role === "admin" ? "Administrators only." : "Approved sellers only.");
  }
  return { uid, profile };
}

/** Wraps a POST-only JSON endpoint with consistent, safe error handling. */
export function handler(fn: (req: VercelRequest) => Promise<Json | void>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      res.status(405).json({ error: "Method not allowed." });
      return;
    }
    try {
      const data = await fn(req);
      res.status(200).json(data ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) {
        res.status(e.status).json({ error: e.message });
      } else if (e instanceof ConfigError) {
        console.error(e.message);
        res.status(500).json({ error: e.message });
      } else {
        console.error(e);
        res.status(500).json({ error: "Something went wrong. Please try again." });
      }
    }
  };
}

export function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function audit(actorId: string, action: string, targetType: string, targetId: string, details: Json = {}) {
  await db.collection(C.auditLogs).add({
    actorId, action, targetType, targetId, details, createdAt: FieldValue.serverTimestamp()
  });
}
