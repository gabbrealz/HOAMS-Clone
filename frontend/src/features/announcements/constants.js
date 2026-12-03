// Same limits as the announcements API.
export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png"];

// Same values the announcements API accepts for each field.
export const CATEGORIES = [
  { value: "info", label: "Info" },
  { value: "reminder", label: "Reminder" },
];

export const PRIORITIES = [
  { value: "high", label: "High priority", dot: "bg-rose-500" },
  { value: "medium", label: "Medium", dot: "bg-amber-500" },
  { value: "low", label: "Low", dot: "bg-emerald-500" },
];

export const ACCESS_LEVELS = [
  { value: "internal", label: "Internal", hint: "Only administrative staff and board members can see it." },
  { value: "community", label: "Community", hint: "Residents, staff and board members can see it." },
  { value: "public", label: "Public", hint: "Everyone can see it, including signed-out visitors." },
];

export const PRIORITY_DOT = Object.fromEntries(PRIORITIES.map((p) => [p.value, p.dot]));

export const ACCESS_STYLE = {
  internal: "bg-amber-100 text-amber-800",
  community: "bg-indigo-50 text-indigo-700",
  public: "bg-emerald-50 text-emerald-700",
};

// How creating / editing opens (admin only):
//   "popup" - a dialog on top of the page
//   "page"  - replaces the list or the announcement, laid out like the reading view
export const FORM_STYLE = "popup";

// Announcements per page (client-side paging over the loaded list).
export const PAGE_SIZE = 3;
