import { useEffect } from "react";
import { Link } from "react-router-dom";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { C } from "@/lib/collections";
import { useNotifications } from "@/hooks/useNotifications";
import { EmptyState } from "@/components/EmptyState";

export default function Notifications() {
  const { items } = useNotifications();

  // Opening this page marks everything as read.
  useEffect(() => {
    const unread = items.filter((n) => !n.read);
    if (!unread.length) return;
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, C.notifications, n.id), { read: true }));
    batch.commit().catch(() => undefined);
  }, [items]);

  return (
    <section className="max-w-2xl mx-auto px-4 md:px-6 py-6">
      <h1 className="font-display text-3xl mb-5">Notifications</h1>
      {items.length === 0 ? (
        <EmptyState title="No notifications yet" description="Order updates, payments and approvals will show up here." />
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const body = (
              <div className={`rounded-2xl border p-4 ${n.read ? "border-obsidian/10 bg-white" : "border-gold/60 bg-surface-2"}`}>
                <div className="flex justify-between gap-3">
                  <p className="font-medium">{n.title}</p>
                  <span className="shrink-0 text-xs text-stone">{n.createdAt?.toDate().toLocaleString() ?? ""}</span>
                </div>
                <p className="mt-1 text-sm text-stone">{n.body}</p>
              </div>
            );
            return n.link ? <Link key={n.id} to={n.link} className="block">{body}</Link> : <div key={n.id}>{body}</div>;
          })}
        </div>
      )}
    </section>
  );
}
