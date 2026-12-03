import { CheckCircle2, History } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { ACTIVITY } from "../data/dashboard-mock.js";
import { formatActivityTime } from "../utils.js";
import { CardLink, SkeletonRows } from "./card-parts.jsx";

/* activity   DashboardActivity[] (see services/mappers.js)
 * loading    show placeholders instead of the list
 * getHref    (item) => path; without it the labels are plain text
 */
export default function ActivityCard({ activity = ACTIVITY, loading = false, getHref }) {
  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-bold text-[#1A1A2E]">
        Recent Activity
      </h2>

      {loading ? (
        <SkeletonRows count={4} className="h-12" />
      ) : activity.length === 0 ? (
        <EmptyState
          icon={History}
          title="No recent activity"
          description="Updates on your concerns will show up here."
        />
      ) : (
        <ul className="flex max-h-82.5 flex-col overflow-y-auto pr-2">
          {activity.map((item, i) => (
            <li key={item.id}>
              <div className="flex items-start gap-3 py-3">
                <CheckCircle2
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-[#2E3192]"
                />

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#1A1A2E] underline decoration-[#D6D8E5] underline-offset-2">
                    <CardLink to={getHref?.(item)}>{item.label}</CardLink>
                  </p>

                  <p className="text-xs text-gray-500">
                    {formatActivityTime(item.createdAt)}
                  </p>
                </div>
              </div>

              {i < activity.length - 1 && (
                <div className="h-px bg-[#D6D8E5]" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
