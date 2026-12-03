/* ---------------- Announcements mappers ----------------
 * Wire format of /announcements/.
 *
 * App models
 *   Announcement         { id, title, content, category, categoryLabel, priority, priorityLabel,
 *                          imageUrls, accessLevel, createdByName, viewCount, react, createdAt, updatedAt }
 *   AnnouncementSummary  { id, title, contentSummary, categoryLabel, priorityLabel, imageUrls, accessLevel,
 *                          createdByName, viewCount, react, updatedAt }   (list items: no content, category, priority)
 *   AnnouncementReaction { viewCount, react }   (result of toggling a reaction)
 *   AnnouncementVersion  { id, title, content, category, categoryLabel, priority, priorityLabel,
 *                          imageUrls, editedById, editedByName, editedAt }
 *
 *   contentSummary  The first 300 characters of the content, ending in "..." if it was cut.
 *                   Only list items have it; the full `content` comes with get, create and update.
 *   AnnouncementVersion  What the announcement looked like BEFORE an edit replaced it. `editedAt` and
 *              `editedByName` describe that edit, not when or by whom the old text was written.
 *              `editedById` is null when the editor's account no longer exists.
 *   viewCount  Distinct signed-in users who have opened the announcement.
 *   react      The signed-in user's own reaction, "like" | "love", or "" when they have not
 *              reacted or are signed out (the API leaves the field out then).
 */

import {
  definedOnly,
  optionalTrimmed,
  registerFieldNames,
  text,
  toJsonOrMultipart,
  uniqueList,
} from "../../../services/mappers.js";

// The announcement form's inputs are named differently from the API's fields.
registerFieldNames({
  access_level: "accessLevel",
  clear_images: "clearImages",
  existing_removed: "existingRemoved",
});

/* ---------- Response mappers (wire -> app) ---------- */

// The API sends `react` only when the viewer has reacted, so a missing field is "".
const mapReact = (react) => text(react).toLowerCase();
const mapViewCount = (count) => (Number.isFinite(count) ? count : 0);

// Fields every announcement shape has. `accessLevel` is "" unless the viewer manages
// announcements: the API only sends it to administrative staff and board members.
// `imageUrls` are short-lived signed URLs, so render them but don't store them.
const mapAnnouncementBase = (announcement) => ({
  id: announcement.id,
  title: text(announcement.title),
  categoryLabel: text(announcement.category_display),
  priorityLabel: text(announcement.priority_display),
  imageUrls: uniqueList(announcement.image_urls),
  accessLevel: text(announcement.access_level).toLowerCase(),
  createdByName: text(announcement.created_by_name), // "Deleted User" if the author is gone
  viewCount: mapViewCount(announcement.view_count),
  react: mapReact(announcement.react),
  updatedAt: text(announcement.updated_at),
});

// List item.
export const mapAnnouncementSummary = (announcement) => ({
  ...mapAnnouncementBase(announcement),
  contentSummary: text(announcement.content_summary),
});

// Full announcement, returned by get, create and update.
export const mapAnnouncement = (announcement) => ({
  ...mapAnnouncementBase(announcement),
  content: text(announcement.content),
  category: text(announcement.category).toLowerCase(),
  priority: text(announcement.priority).toLowerCase(),
  createdAt: text(announcement.created_at),
});

// Result of toggling a reaction: the new total and the user's reaction afterwards
// ("" once it has been removed).
export const mapAnnouncementReaction = (state) => ({
  viewCount: mapViewCount(state.view_count),
  react: mapReact(state.react),
});

// One saved version, from the edit history. Not versioned, so it has no accessLevel, viewCount or react.
export const mapAnnouncementVersion = (version) => ({
  id: version.id,
  title: text(version.title),
  content: text(version.content),
  category: text(version.category).toLowerCase(),
  categoryLabel: text(version.category_display),
  priority: text(version.priority).toLowerCase(),
  priorityLabel: text(version.priority_display),
  imageUrls: uniqueList(version.image_urls),
  editedById: version.edited_by ?? null,
  editedByName: text(version.edited_by_name), // "Deleted User" if the editor is gone
  editedAt: text(version.edited_at),
});

/* ---------- Request mappers (app -> wire) ---------- */

// Text fields of an announcement, for create and partial update. Keys that are undefined
// are left out so the server keeps the stored value. `clearImages: true` removes every
// existing image first (it has no effect on create). `existingRemoved` is an array of
// indices of existing images to remove individually.
export const toAnnouncementPayload = ({
  title,
  content,
  category,
  priority,
  accessLevel,
  clearImages,
  existingRemoved,
}) =>
  definedOnly({
    title: optionalTrimmed(title),
    content: optionalTrimmed(content),
    category,
    priority,
    access_level: accessLevel,
    clear_images: clearImages === undefined ? undefined : Boolean(clearImages),
    existing_removed: existingRemoved === undefined ? undefined : existingRemoved,
  });

// `images` (File[]) are added to the announcement's existing images.
export const toAnnouncementRequest = ({ images, ...fields }) =>
  toJsonOrMultipart(toAnnouncementPayload(fields), "images", images);

// `react` is "like" or "love". Sending the one the user already has removes it.
export const toReactRequest = (react) => ({ json: { react } });
