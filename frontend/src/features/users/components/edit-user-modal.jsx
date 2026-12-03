import { useId, useState } from "react";
import { Loader2, X } from "lucide-react";
import Modal from "#components/ui/modal";
import NameFields from "./name-fields.jsx";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";
import { useFormErrors } from "#hooks/use-form-errors";
import { formatPhoneInput } from "#utils/phone";

const INPUT_BASE =
  "w-full rounded-xl border bg-gray-50 px-3 py-2.5 text-sm text-[#1A1A2E] outline-none transition focus:bg-white focus:ring-2";
const INPUT_OK = "border-gray-200 focus:border-[#2E3192] focus:ring-[#2E3192]/10";

// Fields the modal renders; anything else the server rejects is shown as a toast.
const EDIT_USER_FIELDS = ["firstName", "middleInitial", "lastName", "phone"];

// User-admin version (self-contained form state, native <form>). Not the same
// UI as components/residents/edit-resident-modal.jsx.
//
// onSave(values) must return a promise. It rejects when the API refuses the
// change; the modal then stays open and shows the errors.
export default function EditUserModal({ resident, onClose, onSave }) {
  const uid = useId();
  const { errors, clearError, clearErrors, handleError } = useFormErrors(EDIT_USER_FIELDS);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: resident.firstName || "",
    middleInitial: resident.middleInitial || "",
    lastName: resident.lastName || "",
    phone: resident.phone || "",
  });

  const handleChange = (field, value) => {
    clearError(field);
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    clearErrors();
    setIsSaving(true);
    try {
      await onSave({ id: resident.id, ...form });
    } catch (err) {
      handleError(err, { fallback: "Couldn't save the changes. Try again." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      label="Edit user"
      onClose={isSaving ? undefined : onClose}
      closeOnBackdrop
      backdropClassName="z-[100] bg-black/40"
      className="max-w-lg overflow-hidden"
      offsetY={20}
      scale={0.97}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
        <div>
          <h3 className="text-lg font-bold text-[#1A1A2E]">Edit User</h3>
          <p className="mt-1 text-xs text-gray-500">
            Update the user's account information.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close"
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="space-y-5 px-6 py-6">
          <NameFields
            label="Resident Name"
            value={form}
            onChange={handleChange}
            errors={errors}
          />

          <div>
            <label htmlFor={`${uid}-email`} className="mb-2 block text-xs font-semibold text-[#1A1A2E]">
              Email Address
            </label>
            {/* The API does not allow changing the email from this endpoint. */}
            <input
              id={`${uid}-email`}
              type="email"
              value={resident.email || ""}
              readOnly
              disabled
              aria-describedby={`${uid}-email-note`}
              className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-3 py-2.5 text-sm text-gray-500 outline-none"
            />
            <p id={`${uid}-email-note`} className="mt-1.5 text-[11px] text-gray-400">
              Email addresses can't be changed.
            </p>
          </div>

          <div>
            <label htmlFor={`${uid}-phone`} className="mb-2 block text-xs font-semibold text-[#1A1A2E]">
              Phone Number
            </label>
            <input
              id={`${uid}-phone`}
              type="tel"
              value={form.phone}
              onChange={(e) => handleChange("phone", formatPhoneInput(e.target.value))}
              placeholder="0917 123 4567"
              {...fieldErrorProps(`${uid}-phone-error`, errors.phone)}
              className={`${INPUT_BASE} ${hasErrors(errors.phone) ? FIELD_ERROR_INPUT_CLASS : INPUT_OK}`}
            />
            <FieldError id={`${uid}-phone-error`} errors={errors.phone} />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-full bg-white px-4 py-2.5 text-xs font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-1.5 rounded-full bg-[#2E3192] px-5 py-2.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#252879] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving && <Loader2 size={14} className="animate-spin" />}
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
