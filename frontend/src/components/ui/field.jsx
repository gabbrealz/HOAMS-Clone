import { useId } from "react";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "./field-error.jsx";

/* ---------------- Shared field ----------------
 * Superset of the Field in register.jsx (className / disabled support) and
 * the Field in registration-status.jsx (which always wrapped in "w-full" —
 * that page now passes className="w-full").
 *
 * error -> string | string[]; shows a red outline and the messages below the input.
 */
export default function Field({
  label,
  value,
  onChange,
  className = "",
  type = "text",
  disabled = false,
  required = false,
  placeholder = "",
  error,
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const invalid = hasErrors(error);

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]">
          {label}
        </label>
      )}

      <input
        id={id}
        type={type}
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        {...fieldErrorProps(errorId, error)}
        className={`w-full rounded-2xl border px-4 py-3 text-sm outline-none transition-all duration-200 ${
          disabled
            ? "border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed"
            : `bg-white text-[#1A1A2E] placeholder:text-[#1A1A2E]/30 focus:ring-4 ${
                invalid
                  ? FIELD_ERROR_INPUT_CLASS
                  : "border-[#2E3192]/20 focus:border-[#2E3192] focus:ring-[#2E3192]/10"
              }`
        }`}
      />

      <FieldError id={errorId} errors={error} />
    </div>
  );
}
