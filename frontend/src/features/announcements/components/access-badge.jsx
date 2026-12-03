import { ACCESS_LEVELS, ACCESS_STYLE } from "../constants.js";

// Who can see an announcement. Only administrative staff and board members are told the
// access level (the API leaves it out for everyone else), so for residents this renders nothing.
export default function AccessBadge({ level }) {
  const info = ACCESS_LEVELS.find((o) => o.value === level);
  if (!info) return null;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs ${ACCESS_STYLE[level] ?? "bg-gray-100 text-gray-700"}`}
      title={info.hint}
    >
      {info.label}
      <span className="sr-only"> access</span>
    </span>
  );
}
