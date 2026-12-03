import { apiClient } from "#services/api-client";
import { mapList, unwrapList, unwrapPage } from "#services/mappers";
import {
  mapAnnouncement,
  mapAnnouncementReaction,
  mapAnnouncementSummary,
  mapAnnouncementVersion,
  toAnnouncementRequest,
  toReactRequest,
} from "./mappers.js";

const announcementPath = (id) => `/announcements/${encodeURIComponent(id)}/`;

/* ---------------- Everyone (what comes back depends on who is asking) ---------------- */

// Signed out: public announcements only. Residents: community and public. Administrative
// staff and board members: everything. Ones above the viewer's level are simply absent.
// -> Page of AnnouncementSummary ({ items, count, hasNext, hasPrevious }), for the board.
// The server defaults to 50 per page (max 200).
export const listAnnouncements = async ({ page, pageSize } = {}) =>
  unwrapPage(
    await apiClient("/announcements/", { query: { page, page_size: pageSize } }),
    mapAnnouncementSummary
  );

// -> Announcement. One the viewer may not see gets not_found (404), the same as a
// missing id.
// Opening an announcement while signed in logs a view for the user (once per user), and the
// returned `viewCount` already includes it. Signed-out visitors are not logged.
export const getAnnouncement = async (id) =>
  mapAnnouncement(await apiClient(announcementPath(id)));

/* ---------------- Signed-in users ---------------- */

// react: "like" | "love". Sets the reaction, switches to it, or removes it when the user
// already has that same one. Signed out: unauthorized (401). One the user may not see:
// not_found (404).
// -> AnnouncementReaction ({ viewCount, react }); `react` is "" once the reaction is removed.
export const toggleAnnouncementReact = async (id, react) =>
  mapAnnouncementReaction(
    await apiClient(`${announcementPath(id)}react/`, {
      method: "POST",
      ...toReactRequest(react),
    })
  );

/* ---------------- Staff (administrative staff, board members) ---------------- */
// User administrators are not announcement managers: these reject them with a 403.

// values: { title, content, category?, priority?, accessLevel?, images? }
//   category       "info" | "reminder"            (server default "info")
//   priority       "low" | "medium" | "high"      (server default "medium")
//   accessLevel    "internal" | "community" | "public"   (server default "community")
//   images         File[]: JPG or PNG, 5 MB each, 10 per announcement
export const createAnnouncement = async (values) =>
  mapAnnouncement(
    await apiClient("/announcements/", {
      method: "POST",
      ...toAnnouncementRequest(values),
    })
  );

// changes: any subset of the create values, plus
//   clearImages      true removes every existing image first
//   existingRemoved  array of indices of existing images to remove individually
// `images` are added to the existing ones (10 in total at most), so send `images` together
// with `clearImages: true` to replace them. Editing the title, content, category,
// priority or images keeps the previous version on the server.
export const updateAnnouncement = async (id, changes) =>
  mapAnnouncement(
    await apiClient(announcementPath(id), {
      method: "PATCH",
      ...toAnnouncementRequest(changes),
    })
  );

// The edit history: every version an edit replaced, newest edit first, so the LAST item is the
// original as first published. The current text is not in it (that is getAnnouncement). Empty
// when the announcement was never edited. Not paginated.
// -> AnnouncementVersion[]. One the viewer may not see gets not_found (404), the same as a
// missing id.
export const listAnnouncementVersions = async (id) =>
  mapList(unwrapList(await apiClient(`${announcementPath(id)}versions/`)), mapAnnouncementVersion);

// Permanent: also deletes the announcement's version history and image files.
export const deleteAnnouncement = async (id) => {
  await apiClient(announcementPath(id), { method: "DELETE" });
};
