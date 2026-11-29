import { useState } from "react";
import { brandLogo } from "@/lib/brandLogo";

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

/** Your logo (bag + "AVENZA"): the build-time image, or — if that's missing — made in the browser from /logo.jpg. */
function useBrandLogo() {
  const [src, setSrc] = useState<string | null>("/brand/logo.png");
  const fallback = () => {
    setSrc(null);
    brandLogo().then(setSrc).catch(() => setSrc(""));
  };
  return { src, fallback };
}

/**
 * Header logo: your uploaded logo (bag + "AVENZA").
 * Falls back to the drawn "A" and text if no logo image is available.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  const { src, fallback } = useBrandLogo();
  const cls = compact ? "h-11 w-auto" : "h-14 md:h-16 w-auto";
  if (src === null) return <span className={`${cls} inline-block aspect-[868/483]`} />;
  if (src) return <img src={src} alt="AVENZA" className={cls} onError={fallback} />;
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
  const { src, fallback } = useBrandLogo();
  if (!src) return null;
  return <img src={src} alt="AVENZA" className="h-24 w-auto mx-auto mb-6" onError={fallback} />;
}
