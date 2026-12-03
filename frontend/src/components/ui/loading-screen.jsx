import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useInteractionLock } from "../../hooks/use-interaction-lock.js";

const LOGO_SRC = "/assets/logo_1.png";

/* Logo + message. Layout-neutral: sits inside a card or inside the overlay below. */
export function LoadingIndicator({
  message = "Loading...",
  subMessage,
  compact = false,
}) {
  return (
    <div
      className={[
        "flex flex-col items-center justify-center text-center",
        compact ? "px-6 py-8" : "px-8 py-10",
      ].join(" ")}
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        {/* Subtle outer track */}
        <div className="absolute inset-0 rounded-full border-2 border-[#2E3192]/15" />

        {/* Rotating accent arc */}
        <div
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#F5D000] border-r-[#2E3192]"
          style={{ animationDuration: "1.4s" }}
        />

        {/* Center crest logo */}
        <div className="relative flex h-15 w-15 items-center justify-center rounded-full bg-white p-1 shadow-xs ring-1 ring-neutral-200/80">
          <img
            src={LOGO_SRC}
            alt="Magallanes Village Association logo"
            className="h-full w-full rounded-full object-cover"
          />
        </div>
      </div>

      <p className="mt-5 text-base font-semibold tracking-tight text-[#1A1A2E] sm:text-lg">
        {message}
      </p>

      {subMessage && (
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-neutral-600 sm:text-sm">
          {subMessage}
        </p>
      )}
    </div>
  );
}

/* ---------------- Loading screen ----------------
- A blocking overlay on top of the page the person is already on, not a page of its own.
- While it is mounted, the app underneath is inert (pointer, keyboard, scroll).
- Render it conditionally:  {isLoading && <LoadingScreen />}
 */
export default function LoadingScreen({
  message = "Loading...",
  subMessage,
}) {
  const overlayRef = useRef(null);

  useInteractionLock();

  // Pull focus into the overlay so keystrokes have nowhere else to go
  useEffect(() => {
    overlayRef.current?.focus();
  }, []);

  // Nothing inside is focusable, so Tab must not carry focus out of the overlay
  const trapTab = (e) => {
    if (e.key === "Tab") e.preventDefault();
  };

  return createPortal(
    <div
      ref={overlayRef}
      tabIndex={-1}
      onKeyDown={trapTab}
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-label={message}
      className="fixed inset-0 z-[300] flex cursor-wait items-center justify-center bg-[#1A1A2E]/35 p-4 outline-none backdrop-blur-xs"
    >
      <div className="w-full max-w-xs rounded-3xl border border-white/60 bg-[#F4F5FA]/90 shadow-xl backdrop-blur-md sm:max-w-sm">
        <LoadingIndicator message={message} subMessage={subMessage} compact />
      </div>
    </div>,
    document.body
  );
}