import { db, FieldValue } from "./firebase-admin.js";
import { C } from "./collections.js";

/** Stores an in-app notification. Best-effort: never breaks the action that triggered it. */
export async function notify(userId: string | undefined | null, title: string, body: string, link?: string) {
  if (!userId) return;
  try {
    await db.collection(C.notifications).add({
      userId, title, body, link: link ?? null, read: false, createdAt: FieldValue.serverTimestamp()
    });
  } catch (e) {
    console.error("notify failed", e);
  }
}

export async function notifyMany(userIds: string[], title: string, body: string, link?: string) {
  await Promise.all([...new Set(userIds)].map((u) => notify(u, title, body, link)));
}
