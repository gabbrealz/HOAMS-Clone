import { ApiError, ERROR_CODES, parseErrorResponse } from "./errors.js";

const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000/api"
).replace(/\/+$/, "");

/* ---------------- URL building ---------------- */

const toQueryString = (query) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.append(key, value);
  }
  return params.toString();
};

// The API requires a trailing slash on every path, so it is added here once
// instead of being remembered at each call site.
export const buildUrl = (endpoint, query) => {
  const [rawPath, rawSearch = ""] = String(endpoint).split("?");
  const path = `/${rawPath.replace(/^\/+/, "")}`;
  const pathname = path.endsWith("/") ? path : `${path}/`;
  const search = [rawSearch, toQueryString(query)].filter(Boolean).join("&");
  return `${API_BASE_URL}${pathname}${search ? `?${search}` : ""}`;
};

/* ---------------- Session expiry hook ----------------
 * Called for any 401 so the app can drop its local session. AuthContext
 * registers it. Requests that probe the session on purpose (login, logout,
 * "who am I") opt out with `skipAuthHandler`.
 */
let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
};

/* ---------------- Response reading ---------------- */

const readSuccess = async (response, parseAs) => {
  if (response.status === 204 || response.status === 205) return null;
  if (parseAs === "blob") return response.blob();

  const body = await response.text();
  if (!body) return null;

  try {
    return JSON.parse(body);
  } catch {
    throw new ApiError({
      status: response.status,
      code: ERROR_CODES.INVALID_RESPONSE,
    });
  }
};

const readError = async (response) => {
  let body = null;
  try {
    body = JSON.parse(await response.text());
  } catch {
    // Not JSON; parseErrorResponse falls back to the status code.
  }
  return parseErrorResponse(response.status, body, response.headers.get("Retry-After"));
};

/* ---------------- Client ----------------
 * apiClient(endpoint, options)
 *   method           HTTP method (default GET)
 *   query            { key: value }; empty values are skipped
 *   json             object sent as a JSON body (sets Content-Type)
 *   body             raw body, e.g. FormData (the browser sets its Content-Type)
 *   parseAs          "json" (default) or "blob"
 *   skipAuthHandler  do not run the unauthorized handler on a 401
 *   headers, signal  passed to fetch
 *
 * Resolves with the parsed body (null for 204). Rejects with ApiError.
 */
export async function apiClient(
  endpoint,
  { method = "GET", query, json, body, parseAs = "json", skipAuthHandler = false, headers, signal } = {}
) {
  const hasJson = json !== undefined;

  let response;
  try {
    response = await fetch(buildUrl(endpoint, query), {
      method,
      credentials: "include", // sends the HttpOnly auth_token cookie
      signal,
      headers: {
        Accept: parseAs === "json" ? "application/json" : "*/*",
        ...(hasJson && { "Content-Type": "application/json" }),
        ...headers,
      },
      body: hasJson ? JSON.stringify(json) : body,
    });
  } catch (cause) {
    if (cause?.name === "AbortError") throw cause;
    throw new ApiError({ status: 0, code: ERROR_CODES.NETWORK, cause });
  }

  if (!response.ok) {
    const error = await readError(response);
    if (error.status === 401 && !skipAuthHandler) unauthorizedHandler?.(error);
    throw error;
  }

  return readSuccess(response, parseAs);
}
