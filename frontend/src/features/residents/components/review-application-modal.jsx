import { Eye, Check, X, Loader2 } from "lucide-react";
import Avatar from "#components/ui/avatar";
import Modal from "#components/ui/modal";
import InfoItem from "#components/ui/info-item";
import { getNormalizedDate } from "#utils/date";
import { getFullName } from "#utils/person";

const getInfoItems = (r) => [
  { label: "First Name", value: r.firstName },
  { label: "Middle Initial", value: r.middleInitial },
  { label: "Last Name", value: r.lastName },
  { label: "Unit No.", value: r.unit?.blockAndLot },
  { label: "Email Address", value: r.email, wide: true },
  { label: "Date Registered", value: getNormalizedDate(r.submittedAt) },
  { label: "Phone", value: r.phone },
  { label: "Address", value: r.unit?.address, wide: true },
];

export default function ReviewApplicationModal({
  resident,
  isSubmitting,
  onClose,
  onViewImage,
  onReject,
  onAccept,
}) {
  return (
    <Modal
      open={Boolean(resident)}
      label="Review account"
      className="max-w-lg p-6"
      onClose={isSubmitting ? undefined : onClose}
    >
      {resident && (
        <>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-[#1A1A2E]">
              Review Account
            </h3>

            <p className="mt-1 text-xs text-gray-500">
              Review the applicant's information before making a decision.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-[#F5F6FA] p-4">
          <Avatar person={resident} size="lg" />

          <div>
            <p className="font-semibold text-[#1A1A2E]">
              {getFullName(resident)}
            </p>

            <p className="text-xs text-gray-500">Account application</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {getInfoItems(resident).map(({ label, value, wide }) => (
            <InfoItem key={label} label={label} className={wide ? "sm:col-span-2" : ""}>
              {value}
            </InfoItem>
          ))}
        </div>

        <div className="mt-5 rounded-2xl border border-[#D6D8E5] bg-[#F8F9FC] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#1A1A2E]">
                Submitted Document
              </p>

              <p className="mt-1 text-[11px] text-gray-500">
                Review the applicant's submitted identification document.
              </p>
            </div>

            <button
              type="button"
              onClick={onViewImage}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-[#2E3192] shadow-sm transition-colors hover:bg-[#EEF0F7]"
            >
              <Eye size={14} />
              View Image
            </button>
          </div>
        </div>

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
            onClick={onReject}
            disabled={isSubmitting}
            className="flex items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
          >
            <X size={14} />
            Reject
          </button>

          <button
            type="button"
            onClick={onAccept}
            disabled={isSubmitting}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[#2E3192] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#252878] disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin" size={14} />
            ) : (
              <Check size={14} />
            )}
            {isSubmitting ? "Accepting..." : "Accept"}
          </button>
        </div>
        </>
      )}
    </Modal>
  );
}
