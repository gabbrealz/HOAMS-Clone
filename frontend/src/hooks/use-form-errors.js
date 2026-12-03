import { useCallback, useState } from "react";
import {
  ApiError,
  ERROR_CODES,
  splitFieldErrors,
  summarizeMessages,
} from "#services/errors";
import { useToast } from "#contexts/ToastContext";

/* ---------------- Form errors ----------------
 * Per-field validation messages for a form that submits to the API.
 *
 *   const FIELDS = ["firstName", "email"];                   // module-level constant
 *   const { errors, clearError, clearErrors, handleError } = useFormErrors(FIELDS);
 *
 *   <Field error={errors.firstName} onChange={(v) => { clearError("firstName"); ... }} />
 *
 *   try { await save(); } catch (err) { handleError(err); }
 *
 * handleError() sends each server error where a person will see it:
 *   - validation errors on a field the form renders -> inline, under that field
 *   - non-field errors and fields the form does not render -> a toast
 *   - everything else (network, 403, 409, 429, 5xx, ...) -> a toast
 * Returns true when it put errors inline.
 *
 * `fieldNames` lists the fields the form renders. Keep it a constant so the
 * returned callbacks stay stable.
 */
export function useFormErrors(fieldNames = []) {
  const toast = useToast();
  const [errors, setErrors] = useState({});

  const clearError = useCallback((name) => {
    setErrors((current) => {
      if (!(name in current)) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }, []);

  const clearErrors = useCallback(() => {
    setErrors((current) => (Object.keys(current).length ? {} : current));
  }, []);

  // For checks done in the browser: setFieldErrors({ reason: ["Enter a reason."] })
  const setFieldErrors = useCallback((next) => setErrors(next ?? {}), []);

  const handleError = useCallback(
    (error, { fallback } = {}) => {
      const isValidation =
        error instanceof ApiError &&
        error.code === ERROR_CODES.VALIDATION &&
        (error.hasFieldErrors || error.nonFieldErrors.length > 0);

      if (isValidation) {
        const { inline, leftover } = splitFieldErrors(error, fieldNames);
        setErrors(inline);
        if (leftover.length > 0) toast.error(summarizeMessages(leftover));
        return Object.keys(inline).length > 0;
      }

      if (!(error instanceof ApiError)) console.error(error); // a bug, not an API failure
      toast.error(error, { fallback });
      return false;
    },
    [fieldNames, toast]
  );

  return { errors, clearError, clearErrors, setFieldErrors, handleError };
}
