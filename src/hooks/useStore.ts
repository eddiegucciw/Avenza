import { useQuery } from "@tanstack/react-query";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Store, StoreRating } from "@/types";
import { C } from "@/lib/collections";

/** A store's public profile. */
export function useStore(storeId: string | undefined) {
  return useQuery({
    queryKey: ["store", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const s = await getDoc(doc(db, C.stores, storeId!));
      return s.exists() ? ({ id: s.id, ...s.data() } as Store & { id: string }) : null;
    }
  });
}

/** All ratings for a store, newest first, with the average. */
export function useStoreRatings(storeId: string | undefined) {
  return useQuery({
    queryKey: ["storeRatings", storeId],
    enabled: !!storeId,
    queryFn: async () => {
      const snap = await getDocs(query(collection(db, C.storeRatings), where("storeId", "==", storeId)));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as StoreRating & { id: string })
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      const average = list.length ? list.reduce((n, r) => n + r.stars, 0) / list.length : 0;
      return { list, average, count: list.length };
    }
  });
}
