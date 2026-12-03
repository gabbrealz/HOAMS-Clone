import { Bell } from "lucide-react";

function NotificationButton() {
  return (
    <button
      type="button"
      aria-label="Notifications"
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF0F7] text-[#2E3192] transition-colors hover:bg-[#E4E7F2]"
    >
      <Bell size={20} strokeWidth={1.75} />

      <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500" />
    </button>
  );
}

function getInitials(value = "") {
  const parts = String(value)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function InitialsAvatar({ name }) {
  const initials = getInitials(name);

  return (
    <div
      aria-hidden="true"
      className="relative flex h-16 w-16 shrink-0 select-none items-center justify-center overflow-hidden rounded-full border border-white/35 bg-[#2E3192]/45 text-lg font-bold tracking-wider text-[#F5D000] shadow-lg backdrop-blur-xl ring-1 ring-inset ring-white/25 sm:h-20 sm:w-20 sm:text-xl"
    >
      {/* Subtle top sheen like Apple's specular highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent"
      />
      <span className="relative z-10">{initials}</span>
    </div>
  );
}

/* ---------------- Dashboard header ----------------
- Profile variant (default): admin-dashboard, resident-dashboard, userAd-list.
-   name        -> user's name (or first name)
-   defaultName -> used only when `name` is undefined ("Admin" / "Resident")
- Title variant: pass `title` (+ `subtitle`), used by userAd-reg.
 */
export default function DashboardHeader({
  name,
  defaultName = "Admin",
  title,
  subtitle,
}) {
  if (title) {
    return (
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-[#B69A00] sm:text-2xl">
            {title}
          </h1>

          <p className="mt-1 text-xs text-white">{subtitle}</p>
        </div>

        <NotificationButton />
      </header>
    );
  }

  const displayName = name === undefined ? defaultName : name;

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "2-digit",
    year: "numeric",
  });

  return (
    <header className="flex items-center justify-between gap-4 pb-0">
      <div className="flex min-w-0 items-center gap-4">
        <InitialsAvatar name={displayName} />

        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold text-[#B69A00] sm:text-2xl">
            Hi, <b>{displayName}</b>!
          </h1>

          <p className="text-xs text-white sm:text-sm">{today}</p>
        </div>
      </div>

      <NotificationButton />
    </header>
  );
}