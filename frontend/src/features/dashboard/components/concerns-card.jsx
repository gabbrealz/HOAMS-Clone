import { Link } from "react-router-dom";
import { ChevronRight, MessageSquareWarning } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import {
  CONCERNS,
  STATUS_STYLES,
  PRIORITY_STYLES,
} from "../data/dashboard-mock.js";
import { formatShortDate } from "../utils.js";
import { SkeletonRows } from "./card-parts.jsx";

const VIEW_ALL_CLASS =
  "shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#2E3192] shadow-sm transition-colors hover:bg-[#E4E7F2] active:scale-[0.98] sm:px-4";

const BADGE =
  "rounded-full px-2.5 py-0.5 text-[11px] font-medium sm:py-1 sm:text-xs";

/* concerns   DashboardConcern[] (see services/mappers.js)
- loading    show placeholders instead of the list
- getHref    (concern) => path of that concern's detail page
- moreHref   where "View All" goes (defaults to "/resident/tickets")
 */
export default function ConcernsCard({
  concerns = CONCERNS,
  loading = false,
  getHref,
  moreHref = "/resident/tickets",
}) {
  return (
    <section className="flex h-full min-w-0 flex-col rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <h2 className="text-base font-bold text-[#1A1A2E] sm:text-lg">
          Concerns
        </h2>

        <Link to={moreHref} className={VIEW_ALL_CLASS}>
          View All
        </Link>
      </div>

      {loading ? (
        <SkeletonRows count={3} className="h-12" />
      ) : concerns.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No pending concerns"
          description="Concerns you submit that are still being handled will show up here."
        />
      ) : (
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {concerns.map((c) => {
            const href = getHref?.(c);
            const cardClasses =
              "group block rounded-2xl bg-white/90 p-3.5 shadow-[0_1px_2px_rgba(26,26,46,0.04)] transition-colors hover:bg-white sm:p-4";

            const cardContent = (
              <>
                {/* Top row: Status + Priority badges + Chevron */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`${BADGE} ${STATUS_STYLES[c.status] ?? ""}`}
                    >
                      {c.statusLabel}
                    </span>

                    {c.priority ? (
                      <span
                        className={`${BADGE} ${PRIORITY_STYLES[c.priority] ?? ""}`}
                      >
                        {c.priorityLabel}
                      </span>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-500 sm:text-xs">
                        Not triaged
                      </span>
                    )}
                  </div>

                  {href && (
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2E3192]"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {/* Middle: Readable concern preview */}
                <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-[#1A1A2E] group-hover:text-[#2E3192]">
                  {c.descriptionPreview}
                </p>

                {/* Bottom row: Ticket ID + Date */}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-gray-100 pt-2 text-[11px] text-gray-500 sm:text-xs">
                  <span className="truncate font-mono">{c.ticketCode}</span>
                  <span className="shrink-0">{formatShortDate(c.createdAt)}</span>
                </div>
              </>
            );

            return href ? (
              <Link
                key={c.id}
                to={href}
                aria-label={`View details for ${c.ticketCode}`}
                className={cardClasses}
              >
                {cardContent}
              </Link>
            ) : (
              <div key={c.id} className={cardClasses}>
                {cardContent}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}