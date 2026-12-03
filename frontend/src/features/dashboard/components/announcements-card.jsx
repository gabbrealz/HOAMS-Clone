import { Link } from "react-router-dom";
import { Megaphone } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { ANNOUNCEMENTS } from "../data/dashboard-mock.js";
import { formatShortDate } from "../utils.js";
import { CardLink, SkeletonRows } from "./card-parts.jsx";

const READ_MORE_CLASS =
  "shrink-0 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#2E3192] shadow-sm transition-colors hover:bg-[#E4E7F2]";

/* announcements   DashboardAnnouncement[] (see services/mappers.js)
 * loading         show placeholders instead of the list
 * getHref         (announcement) => path; without it the titles are plain text
 * moreHref        where "Read More" goes; without it the button does nothing yet
 */
export default function AnnouncementsCard({
  announcements = ANNOUNCEMENTS,
  loading = false,
  getHref,
  moreHref,
}) {
  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#1A1A2E]">
          Recent Announcements
        </h2>

        {moreHref ? (
          <Link to={moreHref} className={READ_MORE_CLASS}>
            Read More
          </Link>
        ) : (
          <button className={READ_MORE_CLASS}>Read More</button>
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
        <div className="flex flex-col gap-3">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="flex gap-3 rounded-2xl bg-white/70 p-3 sm:gap-4"
            >
              {a.imageUrls[0] ? (
                <img
                  src={a.imageUrls[0]}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-xl bg-[#D6D8E5] object-cover sm:h-16 sm:w-20"
                />
              ) : (
                <div className="h-16 w-16 shrink-0 rounded-xl bg-[#D6D8E5] sm:h-16 sm:w-20" />
              )}

              <div className="min-w-0">
                <p className="text-[11px] text-[#B69A00] sm:text-xs">
                  {a.categoryLabel} | {formatShortDate(a.createdAt)}
                </p>

                <p className="truncate text-sm font-medium text-[#1A1A2E] underline decoration-[#D6D8E5] underline-offset-2">
                  <CardLink to={getHref?.(a)}>{a.title}</CardLink>
                </p>

                <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-gray-500">
                  {a.contentSummary}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
