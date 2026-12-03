import { Loader2, Trash2, X } from "lucide-react";
import Modal from "./modal.jsx";
import Avatar from "./avatar.jsx";

export default function ConfirmDeleteTicketModal({
  ticket,
  title = "Delete Concern Ticket",
  description = "This action cannot be undone.",
  isSubmitting = false,
  onClose,
  onConfirm,
  // Both default true/preserving existing output; used by callers to trim per side.
  showResidentName = true,
  highlightTicket = false,
}) {
  const resident = ticket?.resident;

  return (
    <Modal open={Boolean(ticket)} label={title} onClose={isSubmitting ? undefined : onClose} className="max-w-md p-6">
      {ticket && (
        <>
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#1A1A2E]">
                {title}
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                This action will permanently remove the ticket and all its history.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>

          <div className="rounded-2xl bg-[#F5F6FA] p-4">
            <div className="flex items-center gap-3">
              {showResidentName && <Avatar person={resident} size="lg" />}

              <div className="min-w-0">
                {showResidentName && (
                  <p className="truncate font-semibold text-[#1A1A2E]">
                    {resident?.name || "—"}
                  </p>
                )}

                <p
                  className={
                    highlightTicket
                      ? "truncate font-mono text-sm font-bold text-[#2E3192]"
                      : "truncate text-xs text-gray-500"
                  }
                >
                  Report ID: {ticket.ticketCode}
                </p>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-5 text-gray-500">
            Are you sure you want to delete this concern ticket? {description}
          </p>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-full bg-[#F1F2F6] px-5 py-2.5 text-xs font-medium text-gray-600 transition-colors hover:bg-[#E5E6EC] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="flex items-center justify-center gap-1.5 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              {isSubmitting ? "Deleting..." : "Delete Ticket"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}