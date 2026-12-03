import { useId } from "react";
import { X } from "lucide-react";
import Modal from "#components/ui/modal";
import { RoleBadge } from "#features/users";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";

const INPUT_BASE_CLASS = "mt-1 w-full rounded-xl border bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#1A1A2E] outline-none transition focus:ring-2";
const INPUT_OK_CLASS = "border-[#D6D8E5] focus:border-[#2E3192] focus:ring-[#2E3192]/10";

const FIELDS = [
  { name: "firstName", label: "First Name" },
  { name: "middleInitial", label: "Middle Initial" },
  { name: "lastName", label: "Last Name", wide: true },
  { name: "email", label: "Email Address", type: "email"},
  { name: "phone", label: "Phone" },
];

// Admin-list version (account edit). Not the same UI as the user-admin one.
// errors -> optional { fieldName: string[] }, for when saving goes through the API.
export default function EditResidentModal({ resident, form, errors = {}, onFieldChange, onSave, onClose }) {
  const uid = useId();

  return (
    <Modal
      open={Boolean(resident)}
      label="Edit account"
      onClose={onClose}
      className="max-w-lg p-6"
    >
      {resident && (
        <>
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#1A1A2E]">
                Edit Account
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Update the resident's account information.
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FIELDS.map(({ name, label, type = "text", wide }) => (
              <div key={name} className={wide ? "sm:col-span-2" : undefined}>
                <label htmlFor={`${uid}-${name}`} className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                  {label}
                </label>
                <input
                  id={`${uid}-${name}`}
                  type={type}
                  value={form[name]}
                  onChange={(e) => onFieldChange(name, e.target.value)}
                  {...fieldErrorProps(`${uid}-${name}-error`, errors[name])}
                  className={`${INPUT_BASE_CLASS} ${hasErrors(errors[name]) ? FIELD_ERROR_INPUT_CLASS : INPUT_OK_CLASS}`}
                />
                <FieldError id={`${uid}-${name}-error`} errors={errors[name]} />
              </div>
            ))}

            <div className="sm:col-span-2">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Role
              </label>

              <div className="mt-1 flex flex-col gap-1">
                {Array.isArray(resident.roles) ? (
                  resident.roles.map((r, i) => (
                    <RoleBadge key={i} role={r} />
                  ))
                ) : (
                  <RoleBadge role={resident.role} />
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#F1F2F6] px-5 py-2.5 text-xs font-medium text-gray-600 transition-colors hover:bg-[#E5E6EC]"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onSave}
              className="rounded-full bg-[#2E3192] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#252878]"
            >
              Save Changes
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
