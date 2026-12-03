import AnnouncementModal from "./announcement-modal";

// "Are you sure you want to cancel?" dialog shown on top of the create / edit form.
export default function DiscardConfirm({ editing, onKeepEditing, onDiscard }) {
  return (
    <AnnouncementModal
      title={editing ? "Discard your changes?" : "Discard this announcement?"}
      onClose={onKeepEditing}
      size="max-w-md"
    >
      <div className="pb-5">
        <p className="text-sm leading-relaxed text-gray-700">
          {editing
            ? "Your changes to this announcement haven't been saved and will be lost."
            : "What you've written and the images you've added haven't been published and will be lost."}
        </p>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onKeepEditing}
            data-autofocus
            className="rounded-full border border-gray-300 px-5 py-2 text-sm font-medium text-[#1A1A2E] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-full bg-rose-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            Discard
          </button>
        </div>
      </div>
    </AnnouncementModal>
  );
}