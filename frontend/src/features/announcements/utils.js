export const capitalize = (v) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : "");

// List items only carry the display label ("High", "Medium"...), not the raw value.
// This turns the label back into "high" | "medium" | "low" (first word, lowercased).
export const priorityKey = (label) => (label || "").trim().toLowerCase().split(/\s+/)[0];

// The API sends full ISO timestamps (updatedAt). Date-only strings are read as local
// time so the day doesn't shift; anything unreadable gives "".
export const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T00:00:00" : value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
};

// Date and time of day, for when an edit happened.
export const formatDateTime = (value) => {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime())
    ? d.toLocaleString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
};

// 1 … 4 5 6 … 12 style list for long page counts, all numbers when short.
export function getPageList(total, current) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const keep = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);
  const out = [];
  keep.forEach((n, i) => {
    if (i) {
      const prev = keep[i - 1];
      if (n - prev === 2) out.push(prev + 1);
      else if (n - prev > 2) out.push("…");
    }
    out.push(n);
  });
  return out;
}

/* ---------- Routes ---------- */

// The reading page for one announcement. One address for everyone, whatever their role (and
// for signed-out visitors), so an email or a shared link can point straight at it.
// Keep in step with the route declared in App.jsx.
export const announcementPath = (id) => `/announcements/${encodeURIComponent(id)}`;

/* ---------- Form helpers ---------- */

export const inputCls = (invalid) =>
  "w-full rounded-xl border bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 " +
  (invalid ? "border-rose-400" : "border-gray-300");

export const describedBy = (id, error, hint) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;
