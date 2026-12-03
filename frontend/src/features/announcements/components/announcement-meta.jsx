import { PRIORITY_DOT } from "../constants.js";
import { formatDate, priorityKey } from "../utils.js";
import AccessBadge from "./access-badge";

// Category | date | priority (and who can see it, for staff). Used on list cards
// (left-aligned) and under the title in the reading view (centered).
// Works with both list items and full announcements.
export default function AnnouncementMeta({ announcement: a, centered = false }) {
  const date = formatDate(a.updatedAt);

  return (
    <div
      className={
        "flex flex-wrap items-center gap-2 text-xs text-gray-500 " +
        (centered ? "justify-center" : "")
      }
    >
      <span>{a.categoryLabel}</span>
      {date && (
        <>
          <span className="h-4 w-px bg-gray-400" aria-hidden="true" />
          <time dateTime={a.updatedAt}>{date}</time>
        </>
      )}
      <span className="h-4 w-px bg-gray-400" aria-hidden="true" />
      <span className="flex items-center gap-1.5">
        <span
          className={`h-2 w-2 rounded-full ${PRIORITY_DOT[priorityKey(a.priorityLabel)] ?? "bg-gray-400"}`}
          aria-hidden="true"
        />
        {a.priorityLabel}
      </span>
      <AccessBadge level={a.accessLevel} />
    </div>
  );
}
