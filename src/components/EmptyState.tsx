import { ReactNode } from "react";

export function EmptyState({ title, description, action }: {
  title: string; description: string; action?: ReactNode;
}) {
  return (
    <div className="border border-dashed border-obsidian/15 rounded-sm py-24 px-8 text-center">
      <h3 className="font-display text-2xl mb-3">{title}</h3>
      <p className="text-stone max-w-md mx-auto mb-6">{description}</p>
      {action}
    </div>
  );
}
