import { useRef, useState } from "react";

// Asks "discard?" before closing a create / edit form that has unsaved input.
// Send every way of closing the form (Cancel button, X, Escape, back button) to
// requestCancel, and render <DiscardConfirm> while `confirming` is true.
export function useDiscardGuard({ form, onCancel }) {
  // The form's values as they were when it opened (the first render has the starting values).
  const startValues = useRef(form.values).current;
  const [confirming, setConfirming] = useState(false);

  const dirty =
    Object.keys(startValues).some((key) => form.values[key] !== startValues[key]) ||
    (form.files?.length ?? 0) > 0 ||
    (form.removed?.length ?? 0) > 0 ||
    Boolean(form.clearImages);

  const requestCancel = () => {
    if (form.saving) return;
    // Nothing typed or changed? Close without asking.
    if (dirty) setConfirming(true);
    else onCancel();
  };

  return {
    dirty,
    confirming,
    requestCancel,
    keepEditing: () => setConfirming(false),
    discard: onCancel,
  };
}