import { Home, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function MyUnitsCard({ unit = null, loading = false, moreHref }) {
  return (
    <section className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <h2 className="mb-3.5 text-base font-bold text-[#1A1A2E] sm:mb-4 sm:text-lg">
        My Units
      </h2>

      {loading ? (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-white" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-white" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-white" />
          </div>
        </div>
      ) : unit ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/85 p-3 shadow-[0_1px_2px_rgba(26,26,46,0.04)]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF0F7] text-[#2E3192]">
              <Home size={18} strokeWidth={1.75} />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1A1A2E]">
                {unit.address || "Assigned unit"}
              </p>
              <span className="mt-1 inline-flex items-center rounded-full py-0.5 text-[11px] font-light">
                {unit.occupancyLabel || "Occupancy unavailable"}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF0F7] text-gray-400">
            <Home size={18} strokeWidth={1.75} />
          </div>

          <p className="text-sm text-gray-500">
            You don't have an assigned unit yet.
          </p>
        </div>
      )}

      {!loading && moreHref && (
        <div className="mt-4 border-t border-[#D6D8E5] pt-3">
          <Link
            to={moreHref}
            className="flex w-full items-center justify-between text-sm font-medium text-[#2E3192] transition-colors hover:text-[#1A1A2E]"
          >
            <span>View My Units</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </section>
  );
}