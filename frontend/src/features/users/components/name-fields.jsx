import { useId } from "react";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";

const INPUT =
  "w-full rounded-xl border bg-gray-50 px-3 py-2.5 text-sm text-[#1A1A2E] outline-none transition focus:bg-white focus:ring-2";
const INPUT_OK = "border-gray-200 focus:border-[#2E3192] focus:ring-[#2E3192]/10";

const FIELDS = [
  { name: "firstName", caption: "First Name", placeholder: "First name", required: true },
  { name: "middleInitial", caption: "M.I.", placeholder: "M.I.", maxLength: 2 },
  { name: "lastName", caption: "Last Name", placeholder: "Last name", required: true },
];

// value    -> object with firstName / middleInitial / lastName
// onChange -> (fieldName, newValue)
// errors   -> { firstName?, middleInitial?, lastName? }, each a string[] (see useFormErrors)
export default function NameFields({ label, value, onChange, errors = {} }) {
  const labelId = useId();
  const baseId = useId();

  return (
    <div role="group" aria-labelledby={labelId}>
      <span
        id={labelId}
        className="mb-2 block text-xs font-semibold text-[#1A1A2E]"
      >
        {label}
      </span>

      <div className="grid grid-cols-[minmax(0,1fr)_90px_minmax(0,1fr)] gap-2">
        {FIELDS.map(({ name, caption, ...input }) => {
          const errorId = `${baseId}-${name}-error`;

          return (
            <div key={name}>
              <input
                type="text"
                name={name}
                value={value[name]}
                onChange={(e) => onChange(name, e.target.value)}
                aria-label={caption}
                {...fieldErrorProps(errorId, errors[name])}
                className={`${INPUT} ${hasErrors(errors[name]) ? FIELD_ERROR_INPUT_CLASS : INPUT_OK}`}
                {...input}
              />

              <p
                aria-hidden="true"
                className="mt-1.5 px-1 text-[10px] text-gray-400"
              >
                {caption}
              </p>

              <FieldError id={errorId} errors={errors[name]} className="px-1 text-[11px]" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
