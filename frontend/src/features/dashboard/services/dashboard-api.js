import { apiClient } from "#services/api-client";
import { mapResidentDashboard, mapStaffDashboard } from "./mappers.js";

/* ---------------- Residents ---------------- */
// Staff and board members are rejected with a 403 unless they also hold the resident role.

// Everything the resident dashboard shows, in one request. Everything is scoped to the
// signed-in resident.
// -> ResidentDashboard { announcements, activity, concerns }
//   announcements  the 3 newest announcements they have not opened yet
//   activity       their 10 newest ticket updates, newest first
//   concerns       all of their new or pending tickets, newest first (not paginated)
// Pass an AbortSignal as `signal` to cancel the request when the page unmounts.
export const getResidentDashboard = async ({ signal } = {}) =>
  mapResidentDashboard(await apiClient("/dashboards/resident/", { signal }));

/* ---------------- Administrative staff, board members ---------------- */
// Residents and user administrators are rejected with a 403.

// Everything the staff dashboard shows, in one request.
// -> StaffDashboard { totalResidents, totalProperties, ongoingConcerns, newConcerns,
//                     pendingRegistrations, recentActivity }
//   totalResidents, totalProperties  counts of everyone and everything, not just what is listed
//   ongoingConcerns                  up to 10 "pending" tickets, newest first
//   newConcerns                      up to 10 "new" tickets, newest first
//   pendingRegistrations             up to 10 applications awaiting a decision, newest first
//   recentActivity                   the signed-in staff member's own ticket updates and resolutions,
//                                    and announcements they created or edited, in the last 14 days,
//                                    newest first. Not capped.
// Pass an AbortSignal as `signal` to cancel the request when the page unmounts.
export const getStaffDashboard = async ({ signal } = {}) =>
  mapStaffDashboard(await apiClient("/dashboards/staff/", { signal }));
