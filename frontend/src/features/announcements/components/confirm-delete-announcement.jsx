import { useState } from "react";
import AnnouncementModal from "./announcement-modal";

// Asks before deleting, since the API removes the version history and image files too.
// onConfirm rejects when the API refuses, which keeps the dialog open with the problem shown.
export default function ConfirmDeleteAnnouncement({ announcement, onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch {
      setError("We couldn't delete the announcement. Please try again.");
      setBusy(false);
    }
  };

  return (
    <AnnouncementModal
      title="Delete this announcement?"
      onClose={busy ? () => {} : onCancel}
      size="max-w-md"
    >
      <div className="pb-5">
        <p className="text-sm leading-relaxed text-gray-700">
          <span className="font-medium text-[#1A1A2E]">{announcement.title}</span> will be
          deleted for good, along with its version history and image files. This can't be undone.
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-800">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            data-autofocus
            className="rounded-full border border-gray-300 px-5 py-2 text-sm font-medium text-[#1A1A2E] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="rounded-full bg-rose-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </AnnouncementModal>
  );
}
