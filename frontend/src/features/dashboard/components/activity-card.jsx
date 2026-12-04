import { useState } from "react";
import { CheckCircle2, History } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { ACTIVITY } from "../data/dashboard-mock.js";
import { formatActivityTime } from "../utils.js";
import { CardLink, SkeletonRows } from "./card-parts.jsx";

const MOBILE_INITIAL_COUNT = 5;

export default function ActivityCard({
  activity = ACTIVITY,
  loading = false,
  getHref,
}) {
  const [expanded, setExpanded] = useState(false);

  const visibleItems = expanded
    ? activity
    : activity.slice(0, MOBILE_INITIAL_COUNT);
  const hasMore = activity.length > MOBILE_INITIAL_COUNT;

  return (
    <section className="flex flex-col rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
        <h2 className="text-base font-bold text-[#1A1A2E] sm:text-lg">
          Recent Activity
        </h2>

        {hasMore && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-medium text-[#2E3192] hover:underline sm:hidden"
          >
            {expanded ? "Show less" : `View all (${activity.length})`}
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonRows count={4} className="h-12" />
      ) : activity.length === 0 ? (
        <EmptyState
          icon={History}
          title="No recent activity"
          description="Updates on your concerns will show up here."
        />
      ) : (
        <>
          {/* Mobile: natural page scroll, capped to 5 items unless expanded */}
          <ul className="flex flex-col divide-y divide-[#D6D8E5] sm:hidden">
            {visibleItems.map((item) => (
              <ActivityRow key={item.id} item={item} getHref={getHref} />
            ))}
          </ul>

          {/* Desktop/Tablet: matches its content height without stretching */}
          <ul className="hidden max-h-[28rem] flex-col divide-y divide-[#D6D8E5] overflow-y-auto pr-2 sm:flex">
            {activity.map((item) => (
              <ActivityRow key={item.id} item={item} getHref={getHref} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ActivityRow({ item, getHref }) {
  const href = getHref?.(item);

  return (
    <li className="py-3 first:pt-1 last:pb-1">
      <div className="group flex items-start gap-3 rounded-xl transition-colors">
        <CheckCircle2
          size={16}
          strokeWidth={2}
          className="mt-0.5 shrink-0 text-[#2E3192]"
        />

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug text-[#1A1A2E] group-hover:text-[#2E3192]">
            {href ? (
              <CardLink
                to={href}
                className="underline decoration-[#D6D8E5] underline-offset-2"
              >
                {item.label}
              </CardLink>
            ) : (
              item.label
            )}
          </p>

          <p className="mt-0.5 text-xs text-gray-500">
            {formatActivityTime(item.createdAt)}
          </p>
        </div>
      </div>
    </li>
  );
}