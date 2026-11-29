import { useState } from "react";

/** AVENZA gold "A" mark with the wordmark and tagline from the design. */
export function LogoMark({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 448 304" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="avzGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFD36B" />
          <stop offset=".5" stopColor="#F5B52E" />
          <stop offset="1" stopColor="#C98A12" />
        </linearGradient>
      </defs>
      <path fill="url(#avzGold)" d="M0 300 L185 22 L238 98 L150 232 L262 205 L215 250 L120 272 L100 300 Z" />
      <path fill="url(#avzGold)" d="M185 22 L290 22 L448 300 L345 300 Z" />
      <path fill="#000" opacity=".18" d="M264 160 L368 160 L448 300 L345 300 Z" />
    </svg>
  );
}

/**
 * Header logo: your uploaded logo (bag + "AVENZA", built from public/logo.png at build time).
 * Falls back to the drawn "A" and text if the image isn't there.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return <img src="/brand/logo.png" alt="AVENZA" className={compact ? "h-11 w-auto" : "h-14 md:h-16 w-auto"} onError={() => setFailed(true)} />;
  }
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className={compact ? "h-7 w-auto" : "h-9 md:h-10 w-auto"} />
      <span className="leading-none">
        <span className="block font-display font-semibold text-[1.55rem] md:text-[1.8rem] tracking-[0.12em] text-obsidian">AVENZA</span>
        {!compact && (
          <span className="block mt-1 text-[0.55rem] md:text-[0.6rem] font-semibold tracking-[0.32em] text-gold">
            FASHION • STYLE • YOU
          </span>
        )}
      </span>
    </span>
  );
}

/** Larger logo for the sign-in and sign-up pages; hidden if the image isn't there. */
export function BigLogo() {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img src="/brand/logo.png" alt="AVENZA" className="h-24 w-auto mx-auto mb-6" onError={() => setFailed(true)} />;
}
