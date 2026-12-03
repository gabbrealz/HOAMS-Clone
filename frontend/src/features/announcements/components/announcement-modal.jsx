import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "./icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Dialog on top of the page. Escape closes it, Tab stays inside, focus returns
// to whatever opened it. Put data-autofocus on the element that should get focus first.
export default function AnnouncementModal({
  title,
  onClose,
  children,
  size = "max-w-2xl",
  closeOnBackdrop = true,
}) {
  const panelRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    (panel?.querySelector("[data-autofocus]") ?? panel?.querySelector(FOCUSABLE) ?? panel)?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, []);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter(
      (n) => n.offsetParent !== null
    );
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4"
      onKeyDown={onKeyDown}
    >
      <div
        className="announce-fade absolute inset-0 bg-black/50"
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`announce-pop relative flex max-h-[92dvh] w-full ${size} flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl focus:outline-none sm:rounded-3xl`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4 sm:px-6">
          <h2 id={titleId} className="text-lg font-bold text-[#1A1A2E]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <XIcon />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pt-5 sm:px-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
