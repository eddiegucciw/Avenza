import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { collection, doc, limitToLast, onSnapshot, orderBy, query } from "firebase/firestore";
import { SendHorizontal } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { Chat, ChatMessage } from "@/types";
import { C } from "@/lib/collections";
import { markRead, sendMessage } from "@/features/chat/chat-service";

export default function ChatThread() {
  const { chatId } = useParams<{ chatId: string }>();
  const { user } = useAuth();
  const [chat, setChat] = useState<(Chat & { id: string }) | null | undefined>(undefined);
  const [messages, setMessages] = useState<(ChatMessage & { id: string })[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chatId) return;
    return onSnapshot(doc(db, C.chats, chatId),
      (s) => setChat(s.exists() ? ({ id: s.id, ...s.data() } as Chat & { id: string }) : null),
      () => setChat(null));
  }, [chatId]);

  useEffect(() => {
    if (!chatId || !chat) return;
    const q = query(collection(db, C.chats, chatId, "messages"), orderBy("createdAt"), limitToLast(200));
    return onSnapshot(q, (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage & { id: string })));
  }, [chatId, !!chat]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mark as read when I open it or a new message arrives for me.
  useEffect(() => {
    if (chat && user && chat.unreadFor === user.uid) markRead(chat.id).catch(() => {});
  }, [chat, user]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  if (chat === undefined) return <div className="p-20 text-center text-stone">Loading…</div>;
  if (!chat || !user) return <div className="p-20 text-center text-stone">Chat not found.</div>;

  const iAmBuyer = chat.buyerId === user.uid;
  const other = iAmBuyer ? chat.sellerId : chat.buyerId;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError(null);
    try {
      await sendMessage(chat!.id, user!.uid, other, text);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message not sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-4 flex flex-col min-h-[calc(100vh-11rem)]">
      <div className="mb-3">
        <h1 className="font-display text-2xl">
          {iAmBuyer ? <Link to={`/store/${chat.sellerId}`} className="hover:text-gold">{chat.storeName} →</Link> : chat.buyerName}
        </h1>
        {chat.productId && (
          <Link to={`/product/${chat.productId}`} className="mt-2 flex items-center gap-3 rounded-xl border border-obsidian/10 bg-white p-2 text-sm">
            {chat.productThumb && <img src={chat.productThumb} alt="" className="w-10 h-12 rounded-lg object-cover" />}
            <span className="truncate">About: {chat.productName}</span>
          </Link>
        )}
      </div>

      <div className="flex-1 space-y-2 py-2">
        {messages.length === 0 && <p className="text-sm text-stone text-center py-10">Say hello and ask about sizes, colours or delivery.</p>}
        {messages.map((m) => {
          const mine = m.senderId === user.uid;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap break-words ${mine ? "bg-gold text-ink rounded-br-md" : "bg-white border border-obsidian/10 rounded-bl-md"}`}>
                {m.text}
                <span className={`block text-[0.65rem] mt-1 ${mine ? "text-ink/60" : "text-stone"}`}>
                  {m.createdAt?.toDate?.().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) ?? "sending…"}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {error && <p className="text-sm text-red-400 mb-2">{error}</p>}
      <form onSubmit={send} className="sticky bottom-24 md:bottom-4 flex gap-2 bg-ivory pt-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Type a message…"
          className="flex-1 rounded-full border border-obsidian/15 bg-white px-4 py-3 outline-none focus:border-gold" />
        <button disabled={busy || !text.trim()} aria-label="Send" className="h-12 w-12 shrink-0 grid place-items-center rounded-full bg-gold text-ink disabled:opacity-50">
          <SendHorizontal className="w-5 h-5" />
        </button>
      </form>
    </section>
  );
}
