import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { useAuth } from "@/hooks/useAuth";

/** Wishlist stored in Firestore at avenza_users/{uid}/wishlist/{productId}. */
export function useWishlist() {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) { setIds(new Set()); return; }
    return onSnapshot(collection(db, C.users, user.uid, "wishlist"),
      (snap) => setIds(new Set(snap.docs.map((d) => d.id))),
      () => setIds(new Set()));
  }, [user]);

  async function toggle(productId: string) {
    if (!user) return false;
    const ref = doc(db, C.users, user.uid, "wishlist", productId);
    if (ids.has(productId)) await deleteDoc(ref);
    else await setDoc(ref, { productId, createdAt: serverTimestamp() });
    return true;
  }

  return { ids, has: (id: string) => ids.has(id), toggle, signedIn: !!user };
}
