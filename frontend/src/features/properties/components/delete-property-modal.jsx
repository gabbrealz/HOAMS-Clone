
import { useState } from "react";
import { Trash2 } from "lucide-react";

import Modal from "#components/ui/modal";

export default function DeletePropertyModal({
  property,
  onClose,
  onConfirm,
  isSubmitting,
  errorMessage = "",
}) {
  const [hasAttempted, setHasAttempted] = useState(false);

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  const handleConfirm = () => {
    setHasAttempted(true);
    onConfirm();
  };

  return (
    <Modal
      open={Boolean(property)}
      label="Delete property confirmation"
      onClose={handleClose}
      className="max-w-sm p-6"
    >
      {property && (
        <>
          {/* ICON */}
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-500">
            <Trash2 size={19} />
          </div>

          {/* HEADER */}
          <h3 className="text-lg font-bold text-[#1A1A2E]">
            Delete Property?
          </h3>

          {/* DESCRIPTION */}
          <p className="mt-2 text-xs leading-relaxed text-gray-500">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[#1A1A2E]">
              {property.address || "this property"}
            </span>
            ? This action cannot be undone.
          </p>

          <p className="mt-2 text-xs leading-relaxed text-gray-500">
            Properties with an assigned owner, registered residents, or
            pending applications cannot be deleted.
          </p>

          {/* ERROR MESSAGE */}
          {hasAttempted && errorMessage && (
            <div className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-600">
              {errorMessage}
            </div>
          )}

          {/* ACTIONS */}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="rounded-full bg-[#F1F2F6] px-5 py-2.5 text-xs font-medium text-gray-600 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="rounded-full bg-red-500 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Deleting..." : "Delete Property"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
