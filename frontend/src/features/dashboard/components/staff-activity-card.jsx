import { CheckCircle2, History } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { formatActivityTime } from "../utils.js";
import { CardLink, SkeletonRows } from "./card-parts.jsx";

export default function StaffActivityCard({
  activity = [],
  loading = false,
  getHref,
}) {
  return (
    <div className="flex h-[420px] flex-col overflow-hidden rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-bold text-[#1A1A2E]">
        Recent Activity
      </h2>

      {loading ? (
        <SkeletonRows count={4} className="h-12" />
      ) : activity.length === 0 ? (
        <EmptyState
          icon={History}
          title="No recent activity"
          description="Your concern updates and announcement activities from the last 14 days will appear here."
        />
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto pr-2">
          {activity.map((item, index) => (
            <li key={item.id}>
              <div className="flex items-start gap-3 py-3">
                <CheckCircle2
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-[#2E3192]"
                />

                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1A1A2E]">
                    <CardLink to={getHref?.(item)}>
                      {item.label}
                    </CardLink>
                  </p>

                  <p className="text-xs text-gray-500">
                    {formatActivityTime(item.occurredAt)}
                  </p>
                </div>
              </div>

              {index < activity.length - 1 && (
                <div className="h-px bg-[#D6D8E5]" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}