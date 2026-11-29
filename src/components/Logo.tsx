
import { useId } from "react";

type LogoProps = {
  compact?: boolean;
};

export function LogoMark({
  className = "h-10 w-10"
}: {
  className?: string;
}) {
  const id = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="AVENZA emblem"
    >
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0B5" />
          <stop offset="35%" stopColor="#E8BD55" />
          <stop offset="70%" stopColor="#C58B23" />
          <stop offset="100%" stopColor="#FFD36A" />
        </linearGradient>

        <filter id={`${id}-glow`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="
              1 0 0 0 1
              0 0.65 0 0 0.35
              0 0 0.1 0 0
              0 0 0 0.9 0"
            result="amber"
          />
          <feMerge>
            <feMergeNode in="amber" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle
        cx="50"
        cy="50"
        r="43"
        fill="#0B0B0D"
        stroke="#7D5B20"
        strokeWidth="1.5"
      />

      <circle
        cx="50"
        cy="50"
        r="37"
        fill="none"
        stroke="#D7A83F"
        strokeOpacity=".25"
        strokeWidth="1"
      />

      <g filter={`url(#${id}-glow)`}>
        <path
          d="M18 76 L46 19 Q50 11 54 19 L82 76 H66 L50 43 L34 76 Z"
          fill={`url(#${id}-gold)`}
        />
        <path
          d="M37 62 H63 L70 76 H30 Z"
          fill="#0B0B0D"
          opacity=".96"
        />
        <path
          d="M50 49 L56 61 H44 Z"
          fill="#FFCA58"
        />
      </g>
    </svg>
  );
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={compact ? "h-9 w-9" : "h-11 w-11 md:h-12 md:w-12"} />

      <span className="flex flex-col leading-none">
        <span
          className={
            compact
              ? "font-display text-xl font-bold tracking-[0.16em] text-obsidian"
              : "font-display text-2xl md:text-3xl font-bold tracking-[0.16em] text-obsidian"
          }
        >
          AVENZA
        </span>

        {!compact && (
          <span className="mt-1 text-[9px] md:text-[10px] font-semibold tracking-[0.3em] text-[#B8872C]">
            FASHION · STYLE · YOU
          </span>
        )}
      </span>
    </span>
  );
}

export function BigLogo() {
  return (
    <div className="flex justify-center mb-6">
      <Logo />
    </div>
  );
}
