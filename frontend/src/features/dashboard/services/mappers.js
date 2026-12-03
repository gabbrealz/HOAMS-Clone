/* ---------------- Dashboard mappers ----------------
 * Wire format of /dashboards/.
 *
 * App models
 *   ResidentDashboard     { assignedUnit, announcements, activity, concerns }
 *   AssignedUnit          { id, address, occupancyLabel }   (the shared Unit, plus the label)
 *   DashboardAnnouncement { id, title, categoryLabel, contentSummary, imageUrls, createdAt }
 *   DashboardActivity     { id, ticketId, ticketCode, label, status, statusLabel, createdAt }
 *   DashboardConcern      { id, ticketCode, descriptionPreview, priority, priorityLabel,
 *                           status, statusLabel, createdAt }
 *
 *   assignedUnit   The unit assigned to the resident, or null if none has been assigned yet.
 *   announcements  The 3 newest announcements the resident has not opened yet.
 *   activity       The 10 newest updates on the resident's own tickets, newest first.
 *   concerns       Every unfinished ("new" or "pending") ticket the resident submitted, newest first.
 *   label          The line the activity card shows, e.g. "Concern resolved: Leaking pipe by the gate".
 *   status         The ticket's status once that update was applied.
 *   priority       "" until staff triage the ticket.
 *   imageUrls      Short-lived signed URLs: render them, don't store them.
 *
 *   StaffDashboard        { totalResidents, totalProperties, ongoingConcerns, newConcerns,
 *                           pendingRegistrations, recentActivity }
 *   StaffConcern          { id, ticketCode, descriptionPreview, resident, priority, priorityLabel,
 *                           status, statusLabel, createdAt }
 *   StaffRegistration     { id, referenceNo, firstName, middleInitial, lastName, email, phone, unit,
 *                           submittedAt }
 *   StaffActivity         { id, kind, label, ticket, announcement, occurredAt }
 *
 *   ongoingConcerns       Up to 10 "pending" tickets, newest first.
 *   newConcerns           Up to 10 "new" tickets, newest first. A ticket is in one list or the other.
 *   pendingRegistrations  Up to 10 applications waiting for a decision, newest first.
 *   recentActivity        What the signed-in staff member did in the last 14 days, newest first. Not capped.
 *   resident              { id, name, email }, or null if the resident's account is gone.
 *                         `id` is the Resident id, not the User id.
 *   kind                  "ticket_updated" | "ticket_resolved" | "announcement_created" | "announcement_edited"
 *   ticket                { id, ticketCode, status, statusLabel } for the ticket kinds, otherwise null.
 *                         `status` is the ticket's status once that update was applied.
 *   announcement          { id, title } for the announcement kinds, otherwise null. The title is the current one.
 *   id (StaffActivity)    Built here: the API gives entries no id of their own. Use it as the React key.
 */

import { mapList, mapUnit, text, uniqueList } from "../../../services/mappers.js";
import { formatPhone } from "../../../utils/phone.js";

/* ---------- Response mappers (wire -> app) ---------- */

// The wire unit carries one display string (`address`); house_number and street are
// write-only on the API. null when the resident has no unit yet.
export const mapAssignedUnit = (unit) =>
  unit
    ? { ...mapUnit(unit), occupancyLabel: text(unit.occupancy_status_display) }
    : null;

export const mapDashboardAnnouncement = (announcement) => ({
  id: announcement.id,
  title: text(announcement.title),
  categoryLabel: text(announcement.category_display),
  contentSummary: text(announcement.content_summary),
  imageUrls: uniqueList(announcement.image_urls),
  createdAt: text(announcement.created_at),
});

const ACTIVITY_PREFIX = {
  resolved: "Concern resolved",
  closed: "Concern closed",
  pending: "Concern updated",
};

const activityLabel = (status, preview) => {
  const prefix = ACTIVITY_PREFIX[status] ?? "Concern updated";
  return preview ? `${prefix}: ${preview}` : prefix;
};

export const mapDashboardActivity = (update) => {
  const status = text(update.status).toLowerCase();
  return {
    id: update.id,
    ticketId: update.ticket_id,
    ticketCode: text(update.ticket_code),
    label: activityLabel(status, text(update.ticket_description_preview)),
    status,
    statusLabel: text(update.status_display),
    createdAt: text(update.created_at),
  };
};

export const mapDashboardConcern = (ticket) => ({
  id: ticket.id,
  ticketCode: text(ticket.ticket_code), // the Report ID shown to residents
  descriptionPreview: text(ticket.description_preview),
  priority: text(ticket.priority).toLowerCase(),
  priorityLabel: text(ticket.priority_display),
  status: text(ticket.status).toLowerCase(),
  statusLabel: text(ticket.status_display),
  createdAt: text(ticket.created_at),
});

export const mapResidentDashboard = (dashboard) => ({
  assignedUnit: mapAssignedUnit(dashboard?.assigned_unit),
  announcements: mapList(dashboard?.recent_announcements, mapDashboardAnnouncement),
  activity: mapList(dashboard?.recent_activity, mapDashboardActivity),
  concerns: mapList(dashboard?.concerns, mapDashboardConcern),
});

/* ---------- Staff dashboard ---------- */

const mapCount = (count) => (Number.isFinite(count) ? count : 0);

// The API only sends the resident to staff and board members, which is who this is for.
const mapStaffConcernResident = (resident) =>
  resident
    ? { id: resident.id, name: text(resident.name), email: text(resident.email) }
    : null;

export const mapStaffConcern = (ticket) => ({
  id: ticket.id,
  ticketCode: text(ticket.ticket_code), // the Report ID
  descriptionPreview: text(ticket.description_preview),
  resident: mapStaffConcernResident(ticket.resident),
  priority: text(ticket.priority).toLowerCase(), // "" until triage sets it
  priorityLabel: text(ticket.priority_display),
  status: text(ticket.status).toLowerCase(),
  statusLabel: text(ticket.status_display),
  createdAt: text(ticket.created_at),
});

export const mapStaffRegistration = (application) => ({
  id: application.id,
  referenceNo: text(application.reference_no),
  firstName: text(application.first_name),
  middleInitial: text(application.middle_initial),
  lastName: text(application.last_name),
  email: text(application.email),
  phone: formatPhone(application.phone),
  unit: mapUnit(application.unit),
  submittedAt: text(application.submitted_at),
});

const mapActivityTicket = (ticket) =>
  ticket
    ? {
        id: ticket.id,
        ticketCode: text(ticket.ticket_code),
        status: text(ticket.status).toLowerCase(),
        statusLabel: text(ticket.status_display),
      }
    : null;

const mapActivityAnnouncement = (announcement) =>
  announcement ? { id: announcement.id, title: text(announcement.title) } : null;

const withDetail = (prefix, detail) => (detail ? `${prefix}: ${detail}` : prefix);

// The line an activity list shows, e.g. "Resolved concern: TKT-20261201-NQ6J2WMC6L54JQKWD".
const staffActivityLabel = ({ kind, ticket, announcement }) => {
  switch (kind) {
    case "ticket_resolved":
      return withDetail("Resolved concern", ticket?.ticketCode);
    case "ticket_updated":
      return withDetail("Updated concern", ticket?.ticketCode);
    case "announcement_created":
      return withDetail("Posted announcement", announcement?.title);
    case "announcement_edited":
      return withDetail("Edited announcement", announcement?.title);
    default:
      return "Activity"; // a kind this app doesn't know yet
  }
};

export const mapStaffActivity = (item) => {
  const kind = text(item.kind);
  const ticket = mapActivityTicket(item.ticket);
  const announcement = mapActivityAnnouncement(item.announcement);
  const occurredAt = text(item.occurred_at);

  return {
    // One ticket or announcement can appear several times, so the key also carries the kind and time.
    id: `${kind}:${ticket?.id ?? announcement?.id ?? ""}:${occurredAt}`,
    kind,
    label: staffActivityLabel({ kind, ticket, announcement }),
    ticket,
    announcement,
    occurredAt,
  };
};

export const mapStaffDashboard = (dashboard) => ({
  totalResidents: mapCount(dashboard?.total_residents),
  totalProperties: mapCount(dashboard?.total_properties),
  totalOngoingConcerns: mapCount(dashboard?.total_ongoing_concerns),
  totalNewConcerns: mapCount(dashboard?.total_new_concerns),
  totalPendingRegistrations: mapCount(dashboard?.total_pending_registrations),
  ongoingConcerns: mapList(dashboard?.ongoing_concerns, mapStaffConcern),
  newConcerns: mapList(dashboard?.new_concerns, mapStaffConcern),
  pendingRegistrations: mapList(dashboard?.pending_registrations, mapStaffRegistration),
  recentActivity: mapList(dashboard?.recent_activity, mapStaffActivity),
});
