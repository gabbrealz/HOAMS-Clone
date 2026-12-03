import { FORM_STYLE } from "../constants.js";
import AnnouncementEditorPage from "./announcement-editor-page";
import AnnouncementEditorPopup from "./announcement-editor-popup";

// Renders the create / edit form from useAnnouncementEditing()'s state, in the style chosen
// by FORM_STYLE. Pages place it twice, once per variant, and only the matching one shows:
//   variant="page"   inside the panel it replaces (check FORM_STYLE === "page" to swap it in)
//   variant="popup"  anywhere, it's a dialog (AnnouncementDialogs does this for you)
export default function AnnouncementEditor({ editing, variant }) {
  const { editor, submit, closeEditor } = editing;
  if (!editor || FORM_STYLE !== variant) return null;

  // A fresh form per announcement (and for "new"), so values never carry over.
  const formKey = editor.id ?? "new";

  return variant === "page" ? (
    <AnnouncementEditorPage
      key={formKey}
      initial={editor.item}
      onSubmit={submit}
      onCancel={closeEditor}
    />
  ) : (
    <AnnouncementEditorPopup
      key={formKey}
      initial={editor.item}
      onSubmit={submit}
      onCancel={closeEditor}
    />
  );
}
