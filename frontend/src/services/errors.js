import { toAppFieldName } from "./mappers.js";

/* ---------------- API errors ----------------
 * Every failed request rejects with an ApiError, including network failures.
 * Branch on `code` (stable); show `getErrorMessage(error)` to people.
 *
 *   error.status          HTTP status, 0 when the server could not be reached
 *   error.code            server code (see ERROR_CODES) or a client-side one
 *   error.message         the server's text
 *   error.fields          { appFieldName: string[] }, validation errors only
 *   error.nonFieldErrors  string[] for errors not tied to a field
 *   error.retryAfter      seconds, on 429
 */

// Codes only one feature's endpoints send live next to that feature's service, e.g.
// PROPERTY_ERROR_CODES in features/properties/services/properties-errors.js.
export const ERROR_CODES = Object.freeze({
  // Sent by the server
  VALIDATION: "validation_error",
  PARSE: "parse_error",
  NOT_AUTHENTICATED: "not_authenticated",
  AUTHENTICATION_FAILED: "authentication_failed",
  PERMISSION_DENIED: "permission_denied",
  NOT_FOUND: "not_found",
  METHOD_NOT_ALLOWED: "method_not_allowed",
  NOT_ACCEPTABLE: "not_acceptable",
  CONFLICT: "application_conflict",
  UNSUPPORTED_MEDIA_TYPE: "unsupported_media_type",
  THROTTLED: "throttled",
  SERVER: "server_error",
  // Raised by the client
  NETWORK: "network_error",
  INVALID_RESPONSE: "invalid_response",
  UNKNOWN: "unknown_error",
});

const DEFAULT_MESSAGE = "Something went wrong. Try again.";
const SESSION_ENDED = "Your session has ended. Sign in again to continue.";
const REQUEST_REJECTED = "The request couldn't be processed. Refresh the page and try again.";

// Codes whose server text is generic or technical get a clearer message here.
// Everything else (validation, not_found, permission_denied, and feature codes such as
// property_conflict) uses the server's own text, which names the actual problem.
const MESSAGE_OVERRIDES = {
  [ERROR_CODES.NETWORK]: "Can't reach the server. Check your connection and try again.",
  [ERROR_CODES.INVALID_RESPONSE]: "The server sent a response that couldn't be read. Try again.",
  [ERROR_CODES.SERVER]: "Something went wrong on our end. Try again in a moment.",
  [ERROR_CODES.NOT_AUTHENTICATED]: SESSION_ENDED,
  [ERROR_CODES.AUTHENTICATION_FAILED]: SESSION_ENDED,
  [ERROR_CODES.PARSE]: REQUEST_REJECTED,
  [ERROR_CODES.METHOD_NOT_ALLOWED]: REQUEST_REJECTED,
  [ERROR_CODES.NOT_ACCEPTABLE]: REQUEST_REJECTED,
  [ERROR_CODES.UNSUPPORTED_MEDIA_TYPE]: REQUEST_REJECTED,
};

export class ApiError extends Error {
  constructor({
    status = 0,
    code = ERROR_CODES.UNKNOWN,
    message,
    fields = {},
    nonFieldErrors = [],
    retryAfter = null,
    details = {},
    cause,
  } = {}) {
    super(message || DEFAULT_MESSAGE, cause ? { cause } : undefined);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.nonFieldErrors = nonFieldErrors;
    this.retryAfter = retryAfter;
    this.details = details;
  }

  get hasFieldErrors() {
    return Object.keys(this.fields).length > 0;
  }
}

/* ---------- Parsing ---------- */

const codeFromStatus = (status) => {
  if (status >= 500) return ERROR_CODES.SERVER;
  return (
    {
      401: ERROR_CODES.NOT_AUTHENTICATED,
      403: ERROR_CODES.PERMISSION_DENIED,
      404: ERROR_CODES.NOT_FOUND,
      429: ERROR_CODES.THROTTLED,
    }[status] ?? ERROR_CODES.UNKNOWN
  );
};

// Field entries are [{ code, message }]; plain strings are tolerated.
const toMessages = (entries) =>
  [].concat(entries ?? [])
    .map((entry) => (typeof entry === "string" ? entry : entry?.message))
    .filter(Boolean);

const readRetryAfter = (detailsValue, headerValue) => {
  const seconds = Number(detailsValue ?? headerValue);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
};

// `body` is the parsed JSON (or null); `retryAfterHeader` is the raw header.
export function parseErrorResponse(status, body, retryAfterHeader = null) {
  const envelope = body && typeof body === "object" ? body.error : null;

  if (!envelope || typeof envelope !== "object") {
    // Not the API's envelope (proxy error page, HTML 404, ...).
    return new ApiError({
      status,
      code: codeFromStatus(status),
      retryAfter: readRetryAfter(null, retryAfterHeader),
    });
  }

  const details = envelope.details && typeof envelope.details === "object" ? envelope.details : {};
  const fields = {};
  const nonFieldErrors = [];

  for (const [key, entries] of Object.entries(details.fields ?? {})) {
    const messages = toMessages(entries);
    if (messages.length === 0) continue; // the API sends empty lists, e.g. non_field_errors: []

    if (key === "non_field_errors") {
      nonFieldErrors.push(...messages);
    } else {
      const name = toAppFieldName(key);
      fields[name] = [...new Set([...(fields[name] ?? []), ...messages])];
    }
  }

  return new ApiError({
    status,
    code: envelope.code || codeFromStatus(status),
    message: typeof envelope.message === "string" ? envelope.message : undefined,
    fields,
    nonFieldErrors,
    retryAfter: readRetryAfter(details.retry_after, retryAfterHeader),
    details,
  });
}

/* ---------- Messages ---------- */

export const formatWait = (seconds) => {
  const [value, unit] =
    seconds < 60
      ? [Math.ceil(seconds), "second"]
      : seconds < 3600
        ? [Math.ceil(seconds / 60), "minute"]
        : [Math.ceil(seconds / 3600), "hour"];
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
};

// First message, plus a count when there are more ("Password must contain a number. (+2 more)").
export const summarizeMessages = (messages) => {
  const unique = [...new Set(messages)];
  if (unique.length === 0) return "";
  return unique.length === 1 ? unique[0] : `${unique[0]} (+${unique.length - 1} more)`;
};

const allMessages = (error) => [...error.nonFieldErrors, ...Object.values(error.fields).flat()];

// The text to show a person for any thrown value. Never leaks raw JS errors.
export function getErrorMessage(error, fallback = DEFAULT_MESSAGE) {
  if (typeof error === "string") return error;
  if (!(error instanceof ApiError)) return fallback;

  if (error.code === ERROR_CODES.THROTTLED) {
    return error.retryAfter
      ? `Too many attempts. Try again in ${formatWait(error.retryAfter)}.`
      : "Too many attempts. Wait a moment and try again.";
  }

  if (error.code === ERROR_CODES.VALIDATION) {
    // The envelope's own message is generic when fields failed ("Some fields are
    // invalid..."), so lead with the specific one.
    return summarizeMessages(allMessages(error)) || error.message;
  }

  if (error.code === ERROR_CODES.UNKNOWN) return fallback;

  return MESSAGE_OVERRIDES[error.code] ?? error.message;
}

/* ---------- Forms ---------- */

const humanize = (name) => {
  const words = name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// Splits a validation error between the fields a form renders and everything
// else, so nothing the server reports is silently dropped.
//   inline    { fieldName: string[] }  show under the matching input
//   leftover  string[]                 show in a toast
export function splitFieldErrors(error, knownFields = []) {
  const inline = {};
  const leftover = [...error.nonFieldErrors];

  for (const [name, messages] of Object.entries(error.fields)) {
    if (knownFields.includes(name)) {
      inline[name] = messages;
    } else {
      leftover.push(...messages.map((message) => `${humanize(name)}: ${message}`));
    }
  }

  return { inline, leftover };
}
