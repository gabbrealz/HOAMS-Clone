import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EllipsisIcon, HistoryIcon, PencilIcon, TrashIcon } from "./icons";

const GAP = 6;
const MARGIN = 8;

const itemBase =
  "flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm transition-colors focus:outline-none";

/* ---------------- Announcement ellipsis menu ----------------
 * An ellipsis button that opens a dropdown menu. Each entry shows only when its handler is
 * passed, so the caller decides who sees what:
 *
 *   onViewHistory   "See Edit History" (always first). Residents get only this one.
 *   onEdit          Edit    (staff)
 *   onDelete        Delete  (staff)
 */
export default function AnnouncementEllipsisMenu({ title, onViewHistory, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null); // { top, right }
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const hasManage = Boolean(onEdit || onDelete);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    setPos(null);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  // Place the menu under the button (or above it when it would run off the screen).
  useLayoutEffect(() => {
    if (!open || !menuRef.current || !triggerRef.current) return;
    const btn = triggerRef.current.getBoundingClientRect();
    const height = menuRef.current.offsetHeight;
    const fitsBelow = btn.bottom + GAP + height + MARGIN <= window.innerHeight;
    const fitsAbove = btn.top - GAP - height >= MARGIN;
    const top = fitsBelow || !fitsAbove ? btn.bottom + GAP : btn.top - GAP - height;
    setPos({ top, right: Math.max(MARGIN, window.innerWidth - btn.right) });
  }, [open]);

  // Move focus to the first item once the menu is placed.
  const placed = pos !== null;
  useEffect(() => {
    if (placed) menuRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [placed]);

  // Close on outside click, scroll, or resize.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (menuRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      close();
    };
    const onDismiss = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("scroll", onDismiss, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("scroll", onDismiss, true);
    };
  }, [open, close]);

  if (!onViewHistory && !hasManage) return null;

  // Hand focus back to the button first so a dialog opened by the action returns to it.
  const choose = (action) => () => {
    close(true);
    action();
  };

  const onMenuKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === "Tab") {
      close();
      return;
    }
    const items = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    let next = null;
    if (e.key === "ArrowDown") next = items[(i + 1) % items.length];
    else if (e.key === "ArrowUp") next = items[(i - 1 + items.length) % items.length];
    else if (e.key === "Home") next = items[0];
    else if (e.key === "End") next = items[items.length - 1];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-label={`More actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 aria-expanded:bg-gray-100"
      >
        <EllipsisIcon />
      </button>

      {open &&
        createPortal(
          // React bubbles events through portals, so stop clicks from reaching the card behind.
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={`Actions for ${title}`}
            onKeyDown={onMenuKeyDown}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: pos?.top ?? 0,
              right: pos?.right ?? 0,
              visibility: pos ? "visible" : "hidden",
            }}
            className="announce-fade z-50 min-w-48 overflow-hidden rounded-2xl border border-gray-200 bg-white py-1.5 shadow-lg"
          >
            {onViewHistory && (
              <button
                type="button"
                role="menuitem"
                onClick={choose(onViewHistory)}
                className={`${itemBase} text-[#1A1A2E] hover:bg-gray-100 focus-visible:bg-gray-100`}
              >
                <HistoryIcon />
                See Edit History
              </button>
            )}

            {onViewHistory && hasManage && (
              <div role="separator" className="my-1.5 border-t border-gray-200" />
            )}

            {onEdit && (
              <button
                type="button"
                role="menuitem"
                onClick={choose(onEdit)}
                className={`${itemBase} text-[#1A1A2E] hover:bg-gray-100 focus-visible:bg-gray-100`}
              >
                <PencilIcon />
                Edit
              </button>
            )}

            {onDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={choose(onDelete)}
                className={`${itemBase} text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50`}
              >
                <TrashIcon />
                Delete
              </button>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
