import logoWide from "@/assets/avenza-logo-wide.svg";
import logoStacked from "@/assets/avenza-logo.svg";
import logoMark from "@/assets/avenza-mark.svg";

/** AVENZA bag mark only (gold and black with an amber glow). */
export function LogoMark({ className = "h-9 w-auto" }: { className?: string }) {
  return <img src={logoMark} alt="" aria-hidden="true" className={className} />;
}

/** Header logo: gold bag + "AVENZA". Compact pages show just the bag. */
export function Logo({ compact = false }: { compact?: boolean }) {
  if (compact) return <img src={logoMark} alt="AVENZA" className="h-11 w-auto" />;
  return <img src={logoWide} alt="AVENZA" className="h-12 md:h-14 w-auto" />;
}

/** Larger logo for the sign-in and sign-up pages. */
export function BigLogo() {
  return <img src={logoStacked} alt="AVENZA" className="h-44 w-auto mx-auto mb-6" />;
}
