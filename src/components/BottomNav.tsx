import { NavLink } from "react-router-dom";
import { Heart, Home, LayoutGrid, MoreHorizontal, User } from "lucide-react";

const TABS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/categories", label: "Categories", icon: LayoutGrid },
  { to: "/wishlist", label: "Wishlist", icon: Heart },
  { to: "/account", label: "Account", icon: User },
  { to: "/more", label: "More", icon: MoreHorizontal }
];

/** Bottom tab bar from the design (phones and tablets). */
export function BottomNav() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#101013]/95 backdrop-blur border-t border-obsidian/10 pb-safe">
      <div className="grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `relative flex flex-col items-center gap-1 pt-3 pb-2.5 text-[0.72rem] ${isActive ? "text-gold" : "text-obsidian/85"}`}>
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute top-0 h-[3px] w-14 rounded-full bg-gold" />}
                <Icon className="w-6 h-6" strokeWidth={isActive ? 2.2 : 1.7} fill={isActive && label === "Home" ? "currentColor" : "none"} />
                <span>{label}</span>
                {isActive && <span className="absolute bottom-0 h-[3px] w-14 rounded-full bg-gold" />}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
