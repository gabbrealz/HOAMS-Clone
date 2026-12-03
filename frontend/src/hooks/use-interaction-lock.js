import { useEffect } from "react";

/* ---------------- Interaction lock ----------------
 * Freezes the app while an overlay (e.g. <LoadingScreen />) is on screen:
 *   - #root becomes `inert`: no pointer, keyboard or focus, and hidden from screen readers
 *   - page scroll is locked, with the scrollbar gutter kept so the layout doesn't jump
 *
 * Reference-counted, so overlapping overlays can't release each other's lock early.
 * Scroll is locked on <html> (not <body>) because index.css sets overflow-y on <html>,
 * which stops <body>'s overflow from reaching the viewport.
 */
let activeLocks = 0;
let release = null;

function acquire() {
  const root = document.getElementById("root");
  const html = document.documentElement;
  const previous = {
    overflow: html.style.overflow,
    scrollbarGutter: html.style.scrollbarGutter,
  };

  root?.setAttribute("inert", "");
  html.style.overflow = "hidden";
  html.style.scrollbarGutter = "stable";

  return () => {
    root?.removeAttribute("inert");
    html.style.overflow = previous.overflow;
    html.style.scrollbarGutter = previous.scrollbarGutter;
  };
}

export function useInteractionLock(active = true) {
  useEffect(() => {
    if (!active) return;

    if (activeLocks === 0) release = acquire();
    activeLocks += 1;

    return () => {
      activeLocks -= 1;
      if (activeLocks === 0) {
        release?.();
        release = null;
      }
    };
  }, [active]);
}