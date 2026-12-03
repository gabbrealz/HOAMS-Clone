import { useNavigate, useLocation } from "react-router-dom";
import { Settings, LogOut } from "lucide-react";

import { useLogout } from "#contexts/LogoutContext";

const LOGO_SRC = "/assets/logo_1.png";

function getInitials(value = "") {
  const parts = String(value)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarButton({ icon: Icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={[
        "flex h-12 w-12 md:h-11 md:w-11 items-center justify-center rounded-2xl transition-all duration-150",
        active
          ? "bg-[#4652A3] text-white"
          : "text-neutral-500 hover:bg-[#E9EBF7] hover:text-[#303873]",
      ].join(" ")}
    >
      <Icon size={20} strokeWidth={1.75} />
    </button>
  );
}

/* ---------------- Sidebar ----------------
- items -> ADMIN_NAV / RESIDENT_NAV / USER_ADMIN_NAV from data/nav-items.js
- profileName -> name used for the glass initials badge (defaults to "U")
- Item shape: { id, label, icon, path }
- Desktop: logo + floating icon column + bottom group (Settings, Log out, Profile).
- Mobile: floating bottom pill with the nav icons only.
 */
export default function Sidebar({ items = [], profileName = "" }) {
  const navigate = useNavigate();
  const location = useLocation();

  const { logout } = useLogout();

  const matches = (path) =>
    path !== "#" &&
    (location.pathname === path || location.pathname.startsWith(`${path}/`));

  // Accepts a path string, or a nav item (checks matchPaths, falls back to path).
  const isActive = (target) => {
    if (typeof target === "string") return matches(target);
    const paths = target.matchPaths ?? [target.path];
    return paths.some(matches);
  };

  const homePath = items.find((i) => i.path && i.path !== "#")?.path ?? "/";
  const initials = getInitials(profileName);
  const profileActive = isActive("/admin/profile");

  return (
    <aside
      className="
        fixed bottom-4 left-1/2 -translate-x-1/2
        z-50

        flex flex-row items-center justify-center
        w-fit
        rounded-full
        bg-[#F4F5FA]
        px-4 py-3
        shadow-lg

        md:sticky md:top-20 md:mt-16 md:self-start
        md:left-auto md:bottom-auto
        md:translate-x-0
        md:flex-col
        md:w-18
        md:h-full
        md:rounded-full
        md:px-0 md:py-5
        md:shadow-none
      "
    >
      <div className="hidden md:flex md:flex-col md:items-center md:mb-4 md:pb-4 md:border-b md:border-neutral-200/90">
        <button
          type="button"
          onClick={() => navigate(homePath)}
          aria-label="Magallanes Village Association Home"
          title="Magallanes Village Association"
          className="group flex h-12 w-12 items-center justify-center rounded-full bg-white p-1 shadow-xs ring-1 ring-neutral-200/80 transition-transform duration-150 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4652A3]"
        >
          <img
            src={LOGO_SRC}
            alt="Magallanes Village Association logo"
            className="h-full w-full rounded-full object-cover"
          />
        </button>
      </div>

      <nav className="flex flex-row items-center gap-2 md:flex-col md:gap-3">
        {items.map((item) => (
          <SidebarButton
            key={item.id}
            icon={item.icon}
            label={item.label}
            active={isActive(item)}
            onClick={() => navigate(item.path)}
          />
        ))}
      </nav>

      <div className="hidden md:flex flex-col items-center gap-3 mt-20">
        <SidebarButton
          icon={Settings}
          label="Settings"
          active={isActive("/settings")}
          onClick={() => navigate("#")}
        />
        <SidebarButton
          icon={LogOut}
          label="Log out"
          active={false}
          onClick={logout}
        />

        <button
          type="button"
          aria-label={profileName ? `${profileName} Profile` : "Profile"}
          title={profileName || "Profile"}
          onClick={() => navigate("#")}
          className={[
            "relative flex h-11 w-11 shrink-0 select-none items-center justify-center overflow-hidden rounded-full border text-xs font-bold tracking-wider shadow-md backdrop-blur-xl ring-1 ring-inset transition-all duration-150 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4652A3]",
            profileActive
              ? "border-white/50 bg-[#2E3192]/75 text-[#F5D000] ring-white/35"
              : "border-white/55 bg-[#2E3192]/45 text-[#F5D000] ring-white/30 hover:bg-[#2E3192]/60",
          ].join(" ")}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/30 to-transparent"
          />
          <span className="relative z-10">{initials}</span>
        </button>
      </div>
    </aside>
  );
}