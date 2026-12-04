import { Link } from "react-router-dom";
import { Megaphone } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { ANNOUNCEMENTS } from "../data/dashboard-mock.js";
import { formatShortDate } from "../utils.js";
import { CardLink, SkeletonRows } from "./card-parts.jsx";

const READ_MORE_CLASS =
  "shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#2E3192] shadow-sm transition-colors hover:bg-[#E4E7F2] active:scale-[0.98] sm:px-4";

export default function AnnouncementsCard({
  announcements = ANNOUNCEMENTS,
  loading = false,
  getHref,
  moreHref,
}) {
  return (
    <section className="flex h-full flex-col rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <h2 className="text-base font-bold text-[#1A1A2E] sm:text-lg">
          Recent Announcements
        </h2>

        {moreHref ? (
          <Link to={moreHref} className={READ_MORE_CLASS}>
            Read More
          </Link>
        ) : (
          <button type="button" className={READ_MORE_CLASS}>
            Read More
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonRows count={3} className="h-22" />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="You're all caught up"
          description="New announcements you haven't read yet will show up here."
        />
      ) : (
        // flex-1 lets the list take all the height the card is given
        <div className="flex flex-1 flex-col gap-2.5 sm:gap-3">
          {announcements.map((a) => {
            const href = getHref?.(a);
            // flex-1 splits any spare height evenly between the items, so the
            // card never ends with an empty gap; items-center keeps the
            // content vertically centered when an item grows taller.
            const itemClasses =
              "group flex flex-1 items-center gap-3 rounded-2xl bg-white/85 p-3 shadow-[0_1px_2px_rgba(26,26,46,0.04)] transition-colors hover:bg-white active:bg-white sm:gap-4 sm:p-3.5";

            const content = (
              <>
                {a.imageUrls?.[0] ? (
                  <img
                    src={a.imageUrls[0]}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl bg-[#D6D8E5] object-cover sm:h-16 sm:w-20"
                  />
                ) : (
                  <div className="h-14 w-14 shrink-0 rounded-xl bg-[#D6D8E5] sm:h-16 sm:w-20" />
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-[#8C7500] sm:text-xs">
                    {a.categoryLabel} <span className="mx-1 text-gray-300">•</span>{" "}
                    {formatShortDate(a.createdAt)}
                  </p>

                  <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[#1A1A2E] group-hover:text-[#2E3192]">
                    {href ? <CardLink to={href}>{a.title}</CardLink> : a.title}
                  </h3>

                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                    {a.contentSummary}
                  </p>
                </div>
              </>
            );

            return href ? (
              <Link key={a.id} to={href} className={itemClasses}>
                {content}
              </Link>
            ) : (
              <div key={a.id} className={itemClasses}>
                {content}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}