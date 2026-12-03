import { useState } from "react";
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncement,
  updateAnnouncement,
} from "../services/announcements-api.js";
import { useToast } from "#contexts/ToastContext";

/* ---------------- Creating, editing and deleting (staff) ----------------
 * State and actions for the editor and the delete confirmation. The page decides what
 * to refresh afterwards through the callbacks:
 *
 *   onCreated(announcement)   onUpdated(announcement)   onDeleted(announcement)
 *
 *   editor     null | { mode: "create" } | { mode: "edit", id, item }   (item = full announcement)
 *   deleting   the announcement waiting for confirmation, or null
 *
 * submit() and confirmDelete() reject when the API refuses, so the form / dialog that called
 * them can show the problem and stay open.
 */
export function useAnnouncementEditing({ onCreated, onUpdated, onDeleted } = {}) {
  const toast = useToast();
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const startCreate = () => setEditor({ mode: "create" });

  // The form needs the full announcement (list items have no content, category or priority).
  // Pass `known` when you already have it, to skip the request.
  const startEdit = async (id, known) => {
    try {
      const full = known?.content !== undefined ? known : await getAnnouncement(id);
      setEditor({ mode: "edit", id, item: full });
    } catch (err) {
      toast.error(err, { fallback: "Couldn't open that announcement for editing." });
    }
  };

  const closeEditor = () => setEditor(null);

  const submit = async (values) => {
    if (editor.mode === "edit") {
      const updated = await updateAnnouncement(editor.id, values);
      setEditor(null);
      toast.success("Changes saved.");
      onUpdated?.(updated);
    } else {
      const created = await createAnnouncement(values);
      setEditor(null);
      toast.success("Announcement published.");
      onCreated?.(created);
    }
  };

  const requestDelete = (announcement) => setDeleting(announcement);
  const cancelDelete = () => setDeleting(null);

  const confirmDelete = async () => {
    const removed = deleting;
    await deleteAnnouncement(removed.id);
    setDeleting(null);
    toast.success("Announcement deleted.");
    onDeleted?.(removed);
  };

  return {
    editor,
    deleting,
    startCreate,
    startEdit,
    closeEditor,
    submit,
    requestDelete,
    cancelDelete,
    confirmDelete,
  };
}
