import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useChats } from "@/hooks/useChats";
import { EmptyState } from "@/components/EmptyState";

export default function Chats() {
  const { user } = useAuth();
  const { chats } = useChats();

  return (
    <section className="max-w-xl mx-auto px-4 md:px-6 py-6">
      <h1 className="font-display text-3xl mb-5">Messages</h1>
      {chats === null ? <p className="text-stone">Loading…</p> : chats.length === 0 ? (
        <EmptyState title="No messages yet" description="Tap “Chat with seller” on any product to ask a question." />
      ) : (
        <div className="rounded-2xl border border-obsidian/10 bg-white divide-y divide-obsidian/10">
          {chats.map((c) => {
            const iAmBuyer = c.buyerId === user?.uid;
            const unread = c.unreadFor === user?.uid;
            return (
              <Link key={c.id} to={`/chats/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 first:rounded-t-2xl last:rounded-b-2xl">
                <div className="w-12 h-12 shrink-0 rounded-xl overflow-hidden bg-surface-2 grid place-items-center">
                  {c.productThumb ? <img src={c.productThumb} alt="" className="w-full h-full object-cover" /> : <MessageCircle className="w-5 h-5 text-gold" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`truncate ${unread ? "font-semibold" : "font-medium"}`}>
                    {iAmBuyer ? c.storeName : c.buyerName}
                    {!iAmBuyer && <span className="ml-2 text-xs text-gold">customer</span>}
                  </p>
                  <p className={`text-sm truncate ${unread ? "text-obsidian" : "text-stone"}`}>
                    {c.lastMessage ? `${c.lastSenderId === user?.uid ? "You: " : ""}${c.lastMessage}` : c.productName ? `About: ${c.productName}` : "No messages yet"}
                  </p>
                </div>
                {unread && <span className="w-2.5 h-2.5 rounded-full bg-gold shrink-0" />}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
