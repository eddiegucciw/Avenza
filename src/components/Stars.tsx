import { Star } from "lucide-react";

/** Read-only star row, e.g. 4.3 ★★★★☆ */
export function Stars({ value, size = "w-4 h-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${value >= n - 0.25 ? "fill-gold text-gold" : "text-obsidian/30"}`} />
      ))}
    </span>
  );
}

/** Tappable 1–5 star picker. */
export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="inline-flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`}>
          <Star className={`w-7 h-7 ${value >= n ? "fill-gold text-gold" : "text-obsidian/30"}`} />
        </button>
      ))}
    </span>
  );
}
