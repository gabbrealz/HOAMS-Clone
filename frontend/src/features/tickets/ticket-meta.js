import { listTickets } from "./services/tickets-api";

/* Shared ticket labels, options and helpers.
 * Shared by the resident and admin concern-ticket screens. */

export const STATUS_STYLES = {
  new: "bg-gray-100 text-gray-700",
  pending: "bg-yellow-100 text-yellow-800",
  resolved: "bg-green-100 text-green-800",
  closed: "bg-blue-100 text-blue-800",
};

export const STATUS_LABELS = {
  new: "New",
  pending: "Pending",
  resolved: "Resolved",
  closed: "Closed",
};

export const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const PRIORITY_STYLES = {
  low: "bg-gray-100 text-gray-700",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
};

// Statuses staff can set (never "new"). Values match the API.
export const STAFF_STATUS_OPTIONS = ["pending", "resolved", "closed"];
// Filter options for the list.
export const STATUS_FILTER_OPTIONS = ["new", "pending", "resolved", "closed"];
export const PRIORITY_OPTIONS = ["low", "medium", "high"];

// Concern categories (value + label), matching the API enumeration.
export const CATEGORY_OPTIONS = [
  { value: "noise", label: "Noise" },
  { value: "parking", label: "Parking" },
  { value: "sanitation", label: "Sanitation & Waste" },
  { value: "maintenance", label: "Maintenance & Facilities" },
  { value: "security", label: "Safety & Security" },
  { value: "pets", label: "Pets & Animals" },
  { value: "property_violation", label: "Property & Construction Violation" },
  { value: "other", label: "Other" },
];

// A ticket is ongoing while it is not resolved or closed.
export const ONGOING_STATUSES = ["new", "pending"];

// A ticket is resolved/closed when the issue has been addressed.
export const RESOLVED_STATUSES = ["resolved", "closed"];

export function categoryLabel(value, label) {
  if (label) return label;
  const match = CATEGORY_OPTIONS.find((option) => option.value === value);
  return match ? match.label : "";
}

export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// The resident ongoing list's "Submitted" cell format (unchanged).
export function formatSubmitted(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Fetch every page of GET /api/tickets/ (the API max page size), newest first,
// so lists can filter/search locally. Same loop as the resident ongoing list.
export async function fetchAllTickets({ pageSize = 200 } = {}) {
  const items = [];
  let page = 1;
  for (;;) {
    const data = await listTickets({ page, pageSize });
    items.push(...data.items);
    if (!data.hasNext) return items;
    page += 1;
  }
}
