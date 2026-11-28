import { ReactNode } from "react";

export function EmptyState({ title, description, action }: {
  title: string; description: string; action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-obsidian/15 bg-surface/60 py-16 px-6 text-center">
      <h3 className="font-display text-2xl mb-2">{title}</h3>
      <p className="text-stone max-w-md mx-auto mb-6">{description}</p>
      {action}
    </div>
  );
}
