import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// Main tabs don't need a back button; every other page gets one.
export const TOP_LEVEL = new Set(["/", "/categories", "/wishlist", "/account", "/more"]);

export function BackButton() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  if (TOP_LEVEL.has(pathname)) return null;

  function back() {
    // React Router keeps a history index; if this page was opened directly, go home instead.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) nav(-1);
    else nav("/");
  }

  return (
    <button onClick={back} aria-label="Go back"
      className="h-10 w-10 shrink-0 -ml-1 grid place-items-center rounded-full bg-surface-2 text-obsidian hover:text-gold">
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}
