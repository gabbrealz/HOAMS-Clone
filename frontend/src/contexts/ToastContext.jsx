import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import ToastViewport from "#components/ui/toast";
import { getErrorMessage } from "#services/errors";

/* ---------------- Toasts ----------------
 *   const toast = useToast();
 *   toast.error(error)            // an ApiError (or any error), or a string
 *   toast.error(error, { fallback: "Couldn't load users." })
 *   toast.success("Saved.")
 *   toast.info("...")
 *
 * Errors are turned into text with getErrorMessage(), so a caught ApiError can
 * be passed straight in. `fallback` is used for anything that is not an
 * ApiError (raw JS errors are never shown). The returned object is stable, so
 * it is safe in hook dependency arrays.
 */

const ToastContext = createContext(null);

const DURATIONS = { error: 5000, success: 3000, info: 5000 };
const MAX_VISIBLE = 3;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const lastId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const dismissAll = useCallback(() => setToasts([]), []);

  const show = useCallback((variant, input, { fallback, duration } = {}) => {
    const message = getErrorMessage(input, fallback);
    if (!message) return;

    const id = ++lastId.current;

    setToasts((current) => {
      // Same message already on screen: keep one toast and restart its timer.
      const existing = current.find(
        (toast) => toast.variant === variant && toast.message === message
      );
      if (existing) {
        return current.map((toast) =>
          toast === existing ? { ...toast, nonce: toast.nonce + 1 } : toast
        );
      }

      const next = { id, variant, message, duration: duration ?? DURATIONS[variant], nonce: 0 };
      return [...current, next].slice(-MAX_VISIBLE);
    });
  }, []);

  const api = useMemo(
    () => ({
      error: (input, options) => show("error", input, options),
      success: (input, options) => show("success", input, options),
      info: (input, options) => show("info", input, options),
      dismiss,
      dismissAll,
    }),
    [show, dismiss, dismissAll]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }
  return context;
}
