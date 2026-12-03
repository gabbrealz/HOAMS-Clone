import { apiClient } from "#services/api-client";
import { unwrapPage } from "#services/mappers";
import {
  mapTicket,
  mapTicketSummary,
  toTicketSubmitRequest,
  toTicketUpdateRequest,
} from "./mappers.js";

const ticketPath = (id) => `/tickets/${encodeURIComponent(id)}/`;

/* ---------------- Residents, administrative staff, board members ---------------- */

// Staff and board members get every ticket; a resident gets only their own.
// -> Page of TicketSummary ({ items, count, hasNext, hasPrevious }), newest first.
// The server defaults to 50 per page (max 200). Filters are exact matches on the raw
// values ("pending", "high", ...); a value that matches nothing gives an empty page.
export const listTickets = async ({ page, pageSize, status, priority, category } = {}) =>
  unwrapPage(
    await apiClient("/tickets/", {
      query: { page, page_size: pageSize, status, priority, category },
    }),
    mapTicketSummary
  );

// -> Ticket, with its timeline. A resident asking for someone else's ticket gets
// not_found (404), the same as a missing id.
export const getTicket = async (id) => mapTicket(await apiClient(ticketPath(id)));

/* ---------------- Residents ---------------- */
// Staff and board members are rejected with a 403 unless they also hold the resident role.

// values: { description, attachments? }
//   attachments  File[]: JPG or PNG, 5 MB each, 5 per request
// The ticket starts as "new", with no category or priority until triage sets them.
export const submitTicket = async (values) =>
  mapTicket(await apiClient("/tickets/", { method: "POST", ...toTicketSubmitRequest(values) }));

/* ---------------- Administrative staff, board members ---------------- */
// User administrators can't handle tickets: these reject them with a 403.

// changes: any of { remarks, status, category, priority, attachments? }; at least one is required.
//   status       "pending" | "resolved" | "closed". Left out, a new ticket becomes pending.
//   remarks      note for the timeline; required when status is "resolved"
//   attachments  File[] for this update, e.g. photos of the fix
// Saving progress: send remarks (and files). Resolving: status "resolved" + remarks.
export const updateTicket = async (id, changes) =>
  mapTicket(
    await apiClient(ticketPath(id), { method: "PATCH", ...toTicketUpdateRequest(changes) })
  );

// Delete a concern ticket permanently.
export const deleteTicket = async (id) => {
  await apiClient(ticketPath(id), { method: "DELETE" });
};
