import { PRIORITY_LABELS, PRIORITY_STYLES, STATUS_LABELS, STATUS_STYLES } from "../ticket-meta";

/* Presentational ticket badges, shared by resident + admin screens. */

export function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.new;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  if (!priority) return null;
  const style = PRIORITY_STYLES[priority] || "bg-gray-100 text-gray-700";
  const label = PRIORITY_LABELS[priority] || priority;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}

// Small filled grey circle with a white "!"; only for high priority.
export function HighPriorityMarker() {
  return (
    <span
      aria-label="High priority"
      title="High priority"
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-400 text-xs font-bold text-white"
    >
      !
    </span>
  );
}
