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
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={[
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 md:h-11 md:w-11 md:rounded-2xl",
        active
          ? "bg-[#4652A3] text-white"
          : "text-neutral-500 hover:bg-[#E9EBF7] hover:text-[#303873]",
      ].join(" ")}
    >
      <Icon size={18} strokeWidth={1.75} className="md:h-5 md:w-5" />
    </button>
  );
}

export default function Sidebar({ items = [], profileName = "" }) {
  const navigate = useNavigate();
  const location = useLocation();

  const { logout } = useLogout();

  const matches = (path) =>
    path !== "#" &&
    (location.pathname === path || location.pathname.startsWith(`${path}/`));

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

        flex flex-row items-center justify-center gap-1.5
        max-w-[calc(100vw-1.5rem)] w-fit
        rounded-full
        bg-[#F4F5FA]/95 backdrop-blur-md
        px-2.5 py-2
        shadow-lg ring-1 ring-black/5

        md:sticky md:top-20 md:mt-16 md:self-start
        md:left-auto md:bottom-auto
        md:translate-x-0
        md:flex-col md:gap-0
        md:max-w-none md:w-18
        md:h-full
        md:rounded-full
        md:bg-[#F4F5FA] md:backdrop-blur-none
        md:px-0 md:py-5
        md:shadow-none md:ring-0
      "
    >
      {/* Desktop Logo */}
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

      {/* Primary Nav */}
      <nav className="flex flex-row items-center gap-1 md:flex-col md:gap-3">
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

      {/* Divider between primary nav and utility actions */}
      <div
        aria-hidden="true"
        className="mx-0.5 h-5 w-px shrink-0 bg-neutral-300/80 md:hidden"
      />

      {/* Utility Actions + Profile (now visible on both mobile & desktop) */}
      <div className="flex flex-row items-center gap-1 md:mt-20 md:flex-col md:gap-3">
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
            "relative flex h-9 w-9 shrink-0 select-none items-center justify-center overflow-hidden rounded-full border text-[11px] font-bold tracking-wider shadow-md backdrop-blur-xl ring-1 ring-inset transition-all duration-150 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4652A3] md:h-11 md:w-11 md:text-xs",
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