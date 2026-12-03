/* ---------------- Field error ----------------
 * Validation messages under a form field. Renders nothing when there are none.
 *
 *   errors   string | string[] | undefined (what useFormErrors() hands out)
 *   id       give the input aria-describedby={id} so screen readers read it
 *
 * Use fieldErrorProps() on the input for the matching aria attributes and
 * FIELD_ERROR_INPUT_CLASS for the red outline.
 */

export const FIELD_ERROR_INPUT_CLASS = "border-rose-400 focus:border-rose-500 focus:ring-rose-500/10";

export const toMessages = (errors) => [].concat(errors ?? []).filter(Boolean);

export const hasErrors = (errors) => toMessages(errors).length > 0;

export const fieldErrorProps = (id, errors) =>
  hasErrors(errors) ? { "aria-invalid": true, "aria-describedby": id } : {};

export default function FieldError({ id, errors, className = "" }) {
  const messages = toMessages(errors);
  if (messages.length === 0) return null;

  return (
    <div
      id={id}
      role="alert"
      className={`mt-1.5 flex flex-col gap-0.5 text-xs font-medium text-rose-600 ${className}`}
    >
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  );
}
