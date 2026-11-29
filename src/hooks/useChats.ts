import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Chat } from "@/types";
import { C } from "@/lib/collections";

/** The signed-in user's chats (as buyer or seller), newest first, live. */
export function useChats() {
  const { user } = useAuth();
  const [chats, setChats] = useState<(Chat & { id: string })[] | null>(null);

  useEffect(() => {
    if (!user) { setChats([]); return; }
    // array-contains only (sorted on the device), so no extra Firestore index is needed.
    const q = query(collection(db, C.chats), where("participants", "array-contains", user.uid));
    return onSnapshot(q,
      (snap) => setChats(snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Chat & { id: string })
        .sort((a, b) => (b.lastAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0) - (a.lastAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0))),
      () => setChats([]));
  }, [user]);

  const unread = (chats ?? []).filter((c) => c.unreadFor === user?.uid).length;
  return { chats, unread };
}
