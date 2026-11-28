import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { useAuth } from "@/hooks/useAuth";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt?: { toDate: () => Date };
}

/** Live list of the signed-in user's notifications (written by the server). */
export function useNotifications(max = 50) {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!user) { setItems([]); return; }
    const q = query(collection(db, C.notifications), where("userId", "==", user.uid), orderBy("createdAt", "desc"), limit(max));
    return onSnapshot(q,
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, "id">) }))),
      () => setItems([]));
  }, [user, max]);

  return { items, unread: items.filter((n) => !n.read).length };
}
