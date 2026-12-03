import AnnouncementEditor from "./announcement-editor";
import AnnouncementHistoryDialog from "./announcement-history-dialog";
import ConfirmDeleteAnnouncement from "./confirm-delete-announcement";

// The dialogs of the staff tools: the editor (when FORM_STYLE is "popup") and the delete
// confirmation. `editing` is the result of useAnnouncementEditing(). `history` (the result of
// useAnnouncementHistory()) adds the edit history dialog.
export default function AnnouncementDialogs({ editing, history }) {
  const { deleting, cancelDelete, confirmDelete } = editing;

  return (
    <>
      <AnnouncementEditor editing={editing} variant="popup" />

      {deleting && (
        <ConfirmDeleteAnnouncement
          announcement={deleting}
          onCancel={cancelDelete}
          onConfirm={confirmDelete}
        />
      )}

      {history && <AnnouncementHistoryDialog history={history} />}
    </>
  );
}
