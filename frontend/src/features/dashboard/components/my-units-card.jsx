import { Home, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function MyUnitsCard({ unit = null, loading = false, moreHref }) {
  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold text-[#1A1A2E]">
        My Units
      </h2>

      {loading ? (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-white" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-white" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-white" />
          </div>
        </div>
      ) : unit ? (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2E3192]">
            <Home size={18} strokeWidth={1.75} />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-medium text-[#1A1A2E]">
              {unit.address || "Assigned unit"}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {unit.occupancyLabel || "Occupancy status unavailable"}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-gray-400">
            <Home size={18} strokeWidth={1.75} />
          </div>

          <p className="text-sm text-gray-500">
            You don't have an assigned unit yet.
          </p>
        </div>
      )}

      {!loading && moreHref && (
        <div className="mt-5 border-t border-gray-200 pt-3">
          <Link
            to={moreHref}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2E3192] transition-colors hover:text-[#1A1A2E]"
          >
            View My Units
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </div>
  );
}