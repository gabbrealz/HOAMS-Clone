import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

/* ---------------- Toast ----------------
 * Presentational only; state lives in context/ToastContext.jsx.
 * Errors use role="alert" (announced right away); the rest use role="status".
 * Hovering or focusing a toast pauses its dismiss timer.
 */

const VARIANTS = {
  error: {
    Icon: AlertCircle,
    role: "alert",
    borderClass: "border-rose-200",
    iconClass: "bg-rose-100 text-rose-600",
  },
  success: {
    Icon: CheckCircle2,
    role: "status",
    borderClass: "border-emerald-200",
    iconClass: "bg-emerald-100 text-emerald-600",
  },
  info: {
    Icon: Info,
    role: "status",
    borderClass: "border-[#2E3192]/20",
    iconClass: "bg-[#2E3192]/10 text-[#2E3192]",
  },
};

function ToastItem({ toast, onDismiss, reduceMotion }) {
  const [paused, setPaused] = useState(false);
  const { Icon, role, borderClass, iconClass } = VARIANTS[toast.variant] ?? VARIANTS.error;

  // `nonce` changes when the same message is raised again, which restarts the timer.
  useEffect(() => {
    if (paused || !toast.duration) return;
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [paused, toast.id, toast.nonce, toast.duration, onDismiss]);

  return (
    <motion.div
      layout
      role={role}
      initial={{ opacity: 0, y: reduceMotion ? 0 : -16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: 0.15 } }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-white p-3.5 shadow-xl shadow-black/10 ${borderClass}`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconClass}`}
      >
        <Icon size={16} aria-hidden="true" />
      </span>

      <p className="min-w-0 flex-1 break-words pt-1.5 text-sm font-medium leading-5 text-[#1A1A2E]">
        {toast.message}
      </p>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3192]/30"
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}

// Sits above every overlay in the app (loading screen is z-[300]).
export default function ToastViewport({ toasts, onDismiss }) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[400] flex flex-col items-center gap-2 px-4 pt-4 sm:pt-5">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            reduceMotion={reduceMotion}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
