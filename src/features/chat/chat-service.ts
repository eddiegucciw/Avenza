import { doc, getDoc, setDoc, updateDoc, serverTimestamp, writeBatch, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";

export const chatIdFor = (sellerId: string, buyerId: string) => `${sellerId}_${buyerId}`;

/** Opens (or starts) the buyer's chat with a store, remembering which product they were looking at. */
export async function openChat(opts: {
  buyerId: string; buyerName: string; sellerId: string; storeName: string;
  product?: { id: string; name: string; thumb?: string };
}) {
  const id = chatIdFor(opts.sellerId, opts.buyerId);
  const ref = doc(db, C.chats, id);
  const product = opts.product
    ? { productId: opts.product.id, productName: opts.product.name.slice(0, 120), productThumb: (opts.product.thumb ?? "").slice(0, 110000) }
    : {};
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      participants: [opts.buyerId, opts.sellerId], buyerId: opts.buyerId, sellerId: opts.sellerId,
      buyerName: opts.buyerName.slice(0, 80) || "Customer", storeName: opts.storeName.slice(0, 80) || "Store",
      ...product, lastMessage: "", lastSenderId: "", unreadFor: null, createdAt: serverTimestamp()
    });
  } else if (opts.product) {
    await updateDoc(ref, product);
  }
  return id;
}

export async function sendMessage(chatId: string, me: string, other: string, text: string) {
  const clean = text.trim().slice(0, 2000);
  if (!clean) return;
  const batch = writeBatch(db);
  batch.set(doc(collection(db, C.chats, chatId, "messages")), { senderId: me, text: clean, createdAt: serverTimestamp() });
  batch.update(doc(db, C.chats, chatId), {
    lastMessage: clean.slice(0, 200), lastSenderId: me, lastAt: serverTimestamp(), unreadFor: other
  });
  await batch.commit();
}

export async function markRead(chatId: string) {
  await updateDoc(doc(db, C.chats, chatId), { unreadFor: null });
}
