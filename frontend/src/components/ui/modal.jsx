import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

/* ---------------- Modal ----------------
 * onClose        -> called on Escape (topmost open modal only) and, with closeOnBackdrop, on outside click
 * label          -> aria-label of the dialog
 * dark           -> dark panel (image viewer)
 * Defaults: z-50, bg-black/40, y: 10, scale: 0.98.
 *
 * `open` defaults to true so a parent that already mounts/unmounts the modal
 * can omit it. When `open` is toggled instead, children are still evaluated
 * by the parent, so guard them (e.g. {item && (...)}) if they read `item`.
 */

const openModals = [];

function useEscapeToClose(open, onClose) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    const token = Symbol("modal");
    openModals.push(token);

    const onKeyDown = (e) => {
      if (e.key === "Escape" && openModals[openModals.length - 1] === token) {
        onCloseRef.current?.();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openModals.splice(openModals.indexOf(token), 1);
    };
  }, [open]);
}

export default function Modal({
  open = true,
  onClose,
  closeOnBackdrop = false,
  label,
  dark = false,
  backdropClassName = "z-50 bg-black/40",
  className = "",
  offsetY = 10,
  scale = 0.98,
  transition = { duration: 0.2 },
  children,
}) {
  useEscapeToClose(open, onClose);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={closeOnBackdrop ? () => onClose?.() : undefined}
          className={`fixed inset-0 flex items-center justify-center p-4 backdrop-blur-sm ${backdropClassName}`}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ opacity: 0, y: offsetY, scale }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: offsetY, scale }}
            transition={transition}
            onMouseDown={closeOnBackdrop ? (e) => e.stopPropagation() : undefined}
            className={`w-full rounded-3xl shadow-2xl ${
              dark ? "bg-[#111]" : "bg-white"
            } ${className}`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
