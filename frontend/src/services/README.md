# API layer

Components never see the API's wire format. The shared plumbing lives in `src/services/`; each feature owns the wire format of its own endpoints in `src/features/<feature>/services/`.

## Shared: `src/services/`

| File | Job |
|---|---|
| `apiClient.js` | `fetch` wrapper: URL + trailing slash, cookie credentials, JSON / multipart / blob, `204`, network failures. Always rejects with `ApiError`. |
| `errors.js` | `ApiError`, parsing of the `{ error: { code, message, details } }` envelope, `getErrorMessage()` for user-facing text. Holds only the error codes every feature can get. |
| `mappers.js` | Helpers several features use: value helpers (`text`, `trimmed`, `optionalTrimmed`, ...), `unwrapList` / `unwrapPage`, `toJsonOrMultipart`, the shared `Unit` model, and the field-name registry. **No feature's field names live here** (except the person names `firstName`, `middleInitial`, `lastName`, which users and registrations share). |

## Per feature: `src/features/<feature>/services/`

| File | Job |
|---|---|
| `<feature>.js` | One function per endpoint: call `apiClient`, run the mapper, return an app model. |
| `<feature>-mappers.js` | **The only place that knows that feature's field names.** Wire to app models, app values to request payloads, and the feature's field names (via `registerFieldNames`). |
| `<feature>-errors.js` | Only where a feature has error codes no other feature sends. |

| Feature | Files |
|---|---|
| `users` | `users.js`, `users-mappers.js` (login, session, user accounts) |
| `residents` | `residents.js`, `residents-mappers.js` |
| `registration` | `registrations.js`, `registrations-mappers.js`, `registrations-errors.js` |
| `properties` | `properties.js`, `properties-mappers.js`, `properties-errors.js` |
| `announcements` | `announcements.js`, `announcements-mappers.js` |
| `tickets` | `tickets.js`, `tickets-mappers.js` |

A feature's service files import from `src/services/` and from each other, never from another feature.

## App models

Each feature's models are documented at the top of its `*-mappers.js`.

```
users          User         { id, email, firstName, middleInitial, lastName, phone, status, roles }
residents      Resident     { id, firstName, middleInitial, lastName, email, phone, unit, roles, createdAt }
registration   Application  { id, firstName, middleInitial, lastName, email, phone, unit, status,
                              submittedAt, rejectionReason, referenceNo }
               Receipt      { id, status, submittedAt, referenceNo, rejectionReason }
properties     Property     { id, address, ownerId, ownerName, ownerEmail, occupancyStatus,
                              occupancyStatusLabel, createdAt, updatedAt }
               Street       { id, name }
announcements  Announcement { id, title, content, category, categoryLabel, priority, priorityLabel,
                              imageUrls, accessLevel, createdByName, viewCount, react, createdAt, updatedAt }
               AnnouncementSummary  { id, title, contentSummary, categoryLabel, priorityLabel, imageUrls, accessLevel,
                              createdByName, viewCount, react, updatedAt }   (list items: no content, category, priority)
               AnnouncementReaction { viewCount, react }   (result of toggleAnnouncementReact)
               AnnouncementVersion  { id, title, content, category, categoryLabel, priority, priorityLabel,
                              imageUrls, editedById, editedByName, editedAt }
tickets        Ticket       { id, ticketCode, description, aiAnalysisSummary, category, categoryLabel,
                              priority, priorityLabel, status, statusLabel, resident, assignedStaffId,
                              assignedStaffName, attachments, updates, createdAt, updatedAt, resolvedAt }
               TicketSummary { id, ticketCode, descriptionPreview, category, categoryLabel, priority,
                              priorityLabel, status, statusLabel, resident, assignedStaffName,
                              createdAt, updatedAt, resolvedAt }   (list items: no description, timeline or files)
               TicketUpdate { id, authorName, remarks, status, statusLabel, attachments, createdAt }
               TicketAttachment { id, url, uploadedAt }
dashboard      ResidentDashboard { announcements, activity, concerns }
               DashboardAnnouncement { id, title, categoryLabel, contentSummary, imageUrls, createdAt }
               DashboardActivity { id, ticketId, ticketCode, label, status, statusLabel, createdAt }
               DashboardConcern { id, ticketCode, descriptionPreview, priority, priorityLabel,
                              status, statusLabel, createdAt }
               StaffDashboard { totalResidents, totalProperties, ongoingConcerns, newConcerns,
                              pendingRegistrations, recentActivity }
               StaffConcern { id, ticketCode, descriptionPreview, resident, priority, priorityLabel,
                              status, statusLabel, createdAt }
               StaffRegistration { id, referenceNo, firstName, middleInitial, lastName, email, phone,
                              unit, submittedAt }
               StaffActivity { id, kind, label, ticket, announcement, occurredAt }
shared         Unit         { id, address }
               Page         { items, count, hasNext, hasPrevious }
```

Text is always a string (`""`, never `null`), lists are always arrays, `unit` is `null` when absent.

On a `Property` and on a `Unit`, `address` is the one string to show: the house number and street together (`12 Sampaguita St.`). `houseNumber` and `streetId` are only sent when creating or editing a property; the API never returns them. The streets to choose from come from `listStreets()`, a short fixed list.

`accessLevel` is `""` unless the signed-in user manages announcements (administrative staff, board members): the API only sends it to them. `imageUrls` are short-lived signed URLs: render them, don't store them. `react` (`"like"` | `"love"`) is the signed-in user's own reaction and is `""` when they have none or are signed out; `viewCount` counts distinct signed-in viewers. `getAnnouncement` logs the signed-in user's first view, and `toggleAnnouncementReact(id, react)` sets, switches or removes their reaction. `listAnnouncementVersions(id)` (staff only) returns the edit history as a plain array, newest edit first, so the last item is the original. A version is the announcement as it was *before* an edit, so `editedAt` / `editedByName` describe that edit; the current text is not in the list (use `getAnnouncement`).

On a ticket, `resident`, `assignedStaffId` and `aiAnalysisSummary` are only sent to staff and board members: for a resident they are `null`, `null` and `""`. `category` and `priority` are `""` until triage sets them, `resolvedAt` is `""` until the ticket is resolved, and attachment `url`s are short-lived signed URLs too. `ticketCode` is the Report ID to show people; `id` is for API calls.

## When the API changes

- **Field renamed or added in a response**: edit the matching `map*` function in that feature's `*-mappers.js`. No component changes unless a component needs the new field.
- **Field renamed in a request**: edit the matching `to*` function in the same file.
- **A validation error uses a new field name**: if the form's field is named differently, add the pair to the `registerFieldNames({ ... })` call in that feature's `*-mappers.js`. A name that two or more features use goes in `services/mappers.js` instead. Registering one wire name as two different form names throws when the app loads.
- **New error code**: one every feature can get goes in `ERROR_CODES` in `services/errors.js` (with a wording in `MESSAGE_OVERRIDES` if the server's text isn't good enough). One only a single feature sends goes in that feature's `*-errors.js`, e.g. `PROPERTY_ERROR_CODES.CONFLICT`.
- **A helper a second feature needs**: move it from the feature's `*-mappers.js` to `services/mappers.js`. Features never import each other's mappers.
- **Pagination**: `GET /properties/` is paginated (50 per page, max 200). `listProperties({ page, pageSize })` returns a `Page`; `listAllProperties()` walks every page. `listStreets()` is not paginated and returns a plain array. `GET /announcements/` is paginated the same way: `listAnnouncements({ page, pageSize })` returns a `Page` of `AnnouncementSummary`, and `listTickets({ page, pageSize, status, priority, category })` a `Page` of `TicketSummary`. Paginated endpoints must use `unwrapPage()`: `unwrapList()` accepts `{ results: [...] }` but returns only that first page.
- **Dashboard**: `getResidentDashboard()` (`GET /dashboards/resident/`) returns the whole resident dashboard in one request: the 3 newest unopened announcements, the 10 newest updates on the resident's own tickets, and all of their new or pending tickets (not paginated). `getStaffDashboard()` (`GET /dashboards/staff/`, administrative staff and board members) does the same for staff: resident and property totals, up to 10 each of `pending` tickets, `new` tickets and pending registrations, and the signed-in staff member's own activity from the last 14 days (not capped). A ticket is in `ongoingConcerns` or `newConcerns`, never both. `StaffActivity.id` is built in the mapper because the API gives entries none.
- **Images on announcements**: pass `images` (`File[]`) to `createAnnouncement` / `updateAnnouncement` and the request is sent as multipart automatically; without files it is JSON. New images are added to the existing ones (5 max); `clearImages: true` removes the existing ones first, so `images` + `clearImages` replaces them.
- **Files on tickets**: `submitTicket` and `updateTicket` take `attachments` (`File[]`) and switch to multipart the same way (JSON without files). Ticket updates are all optional but at least one is needed; an unset select (`""`) is left out, not sent.
- **New endpoint**: add a function to the feature's service file and a mapper to its `*-mappers.js` if it returns a new shape.

## Errors in the UI

```js
try {
  await createStaffAccount(values);
} catch (err) {
  handleError(err);            // from useFormErrors(FIELDS)
}
```

- `useFormErrors(fields)` puts validation errors under the matching `<Field error={errors.x} />` and sends everything else (network, 403, 409, 429, 5xx, non-field errors) to a toast.
- Outside forms: `toast.error(err, { fallback: "Couldn't load users." })`.
- Branch on `err.code`, never on the message text: `ERROR_CODES` for shared codes, or the feature's own (`PROPERTY_ERROR_CODES`).
