import { ArrowLeft } from "lucide-react";
import VillageBackdrop from "./village-backdrop.jsx";

/* ---------------- Auth shell ----------------
 * Shared by login, register and registration-status.
 * onBack             -> "Back to Home" handler (pages keep their own navigate)
 * maxWidthClassName  -> "max-w-md" (login/status) or "max-w-4xl" (register)
 * The white card itself stays in each page (its padding differs: sm:p-10 / sm:p-12).
 */
export default function AuthShell({
  children,
  onBack,
  maxWidthClassName = "max-w-md",
}) {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6 py-12">
      <VillageBackdrop />

      {/* Back Button */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="absolute left-4 top-4 z-20 flex items-center gap-1.5 rounded-full border border-white/20 bg-[#1A1A2E]/40 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm backdrop-blur-md transition-all hover:bg-[#1A1A2E]/60 sm:left-6 sm:top-6 sm:gap-2 sm:rounded-xl sm:bg-white/10 sm:px-4 sm:py-2 sm:text-xs sm:hover:bg-white/20"
        >
          <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          Back to Home
        </button>
      )}

      <div className={`relative z-10 mx-auto w-full ${maxWidthClassName}`}>
        {children}
      </div>
    </div>
  );
}
