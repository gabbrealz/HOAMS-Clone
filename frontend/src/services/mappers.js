/* ---------------- Shared mapping helpers ----------------
 * Each feature owns the wire format of its own data: its response mappers, request
 * payload builders and field names live in
 * `features/<feature>/services/<feature>-mappers.js`. This file holds only what several
 * features use:
 *
 *   - value helpers (text, trimmed, optionalTrimmed, ...)
 *   - list and page unwrapping
 *   - the JSON-or-multipart request builder
 *   - the registry that turns wire field names into form field names
 *   - the Unit model (residents and registrations both return it)
 *
 * Shared models
 *   Unit   { id, address }   (address is the house number and street as one string)
 *   Page   { items, count, hasNext, hasPrevious }   (paginated lists; items are app models)
 *
 * Every mapper, here and in the features, follows the same rules:
 *   - camelCase keys
 *   - text fields are always strings ("" instead of null / undefined)
 *   - list fields are always arrays
 *   - phone is spaced ("09XX XXX XXXX") in the app and sent as digits ("09XXXXXXXXX")
 *   - nested objects that may be absent (unit) are null
 *   - fields no component reads are left out; add them to the feature's mapper when one needs them
 */

import { toPhoneDigits } from "../utils/phone.js";

/* ---------- Field names (used to key validation errors) ---------- */

// Wire name -> the name the app's forms use. Fields not registered keep their name.
// Each feature registers its own in its *-mappers.js, so a feature's names are known as
// soon as its service module is loaded. Names several features share are registered here.
const FIELD_NAMES = {};

export const registerFieldNames = (names) => {
  for (const [wireName, appName] of Object.entries(names)) {
    const existing = FIELD_NAMES[wireName];
    // Registering the same pair again (two features, hot reload) is fine; a conflict is a bug.
    if (existing !== undefined && existing !== appName) {
      throw new Error(
        `Field "${wireName}" is already registered as "${existing}", so it can't also be "${appName}".`
      );
    }
    FIELD_NAMES[wireName] = appName;
  }
};

// Used by more than one feature (users, registrations).
registerFieldNames({
  first_name: "firstName",
  middle_initial: "middleInitial",
  last_name: "lastName",
});

// Accepts dotted paths from nested errors ("roles.0" -> "roles").
export const toAppFieldName = (wireName) => {
  const root = String(wireName).split(".")[0];
  return FIELD_NAMES[root] ?? root;
};

/* ---------- Helpers ---------- */

export const text = (value) => (value == null ? "" : String(value));
export const trimmed = (value) => text(value).trim();
export const optionalTrimmed = (value) => (value === undefined ? undefined : trimmed(value));
export const optionalPhone = (value) => (value === undefined ? undefined : toPhoneDigits(value));
// undefined = leave unchanged, null or "" = clear the relation, anything else = that id.
export const optionalId = (value) =>
  value === undefined ? undefined : value === null || value === "" ? null : value;
// An unset <select> ("") means "leave unchanged", not "clear it": the API rejects "".
export const optionalChoice = (value) => (value ? value : undefined);
export const uniqueList = (value) => (Array.isArray(value) ? [...new Set(value)] : []);
export const mapList = (value, mapItem) => (Array.isArray(value) ? value.map(mapItem) : []);
export const definedOnly = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

// For endpoints that are not paginated, which return a plain array. `results` is
// tolerated, but only the first page of it: paginated endpoints (properties,
// announcements, tickets) must go through unwrapPage() or everything after page 1 is
// silently dropped.
export const unwrapList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  throw new Error("Expected the API to return a list.");
};

// For paginated endpoints: { count, next, previous, results }. A plain array is
// treated as one complete page. `mapItem` runs on every item.
export const unwrapPage = (data, mapItem) => {
  if (Array.isArray(data)) {
    return { items: data.map(mapItem), count: data.length, hasNext: false, hasPrevious: false };
  }
  if (Array.isArray(data?.results)) {
    return {
      items: data.results.map(mapItem),
      count: Number.isFinite(data.count) ? data.count : data.results.length,
      hasNext: Boolean(data.next),
      hasPrevious: Boolean(data.previous),
    };
  }
  throw new Error("Expected the API to return a list.");
};

// Requests that may carry files: JSON when there are none, otherwise multipart/form-data,
// the only way to upload them (one `fileField` entry per file). Spread the result into
// the apiClient options.
export const toJsonOrMultipart = (payload, fileField, files) => {
  const list = Array.isArray(files) ? files.filter(Boolean) : [];
  if (list.length === 0) return { json: payload };

  const form = new FormData();
  for (const [key, value] of Object.entries(payload)) form.append(key, String(value));
  for (const file of list) form.append(fileField, file);
  return { body: form };
};

/* ---------- Shared models (wire -> app) ---------- */

export const mapUnit = (unit) =>
  unit
    ? { id: unit.id, address: text(unit.address) }
    : null;
