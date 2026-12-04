import { Link } from "react-router-dom";
import { MessageSquareWarning } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import {
  STATUS_STYLES,
  PRIORITY_STYLES,
} from "../data/dashboard-mock.js";
import { formatShortDate } from "../utils.js";
import { SkeletonRows } from "./card-parts.jsx";

const BADGE = "rounded-full px-2.5 py-1 text-xs font-medium";

export default function StaffConcernsCard({
  title,
  concerns = [],
  loading = false,
  getHref,
  emptyTitle = "No concerns found",
  emptyDescription = "There are currently no concerns in this list.",
}) {
  return (
    <div className="flex h-[420px] flex-col overflow-hidden rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#1A1A2E]">
          {title}
        </h2>

        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs text-gray-500">
          Latest {concerns.length}
        </span>
      </div>

      {loading ? (
        <SkeletonRows count={3} className="h-14" />
      ) : concerns.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-2xl">
          <table className="w-full min-w-[850px] border-collapse text-center text-sm">
            <thead>
              <tr className="whitespace-nowrap bg-[#2E3192] text-xs uppercase tracking-wide text-white">
                <th className="px-4 py-3 font-medium">Report ID</th>
                <th className="px-4 py-3 font-medium">Concern</th>
                <th className="px-4 py-3 font-medium">Resident</th>
                <th className="px-4 py-3 font-medium">Submitted</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>

            <tbody>
              {concerns.map((concern, index) => (
                <tr
                  key={concern.id}
                  className={index % 2 === 0 ? "bg-white" : "bg-[#F8F9FC]"}
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500">
                    {concern.ticketCode}
                  </td>

                  <td className="px-4 py-3 text-[#1A1A2E]">
                    <p
                      className="mx-auto max-w-56 truncate"
                      title={concern.descriptionPreview}
                    >
                      {concern.descriptionPreview || "No description"}
                    </p>
                  </td>

                  <td className="px-4 py-3">
                    <div className="min-w-36">
                      <p className="truncate font-medium text-[#1A1A2E]">
                        {concern.resident?.name || "Unknown resident"}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {concern.resident?.email || "No email"}
                      </p>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                    {formatShortDate(concern.createdAt)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {concern.priority ? (
                      <span
                        className={`${BADGE} ${PRIORITY_STYLES[concern.priority] ?? "bg-gray-100 text-gray-600"}`}
                      >
                        {concern.priorityLabel || concern.priority}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Not set</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`${BADGE} ${STATUS_STYLES[concern.status] ?? "bg-gray-100 text-gray-600"}`}
                    >
                      {concern.statusLabel || concern.status}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {getHref && (
                      <Link
                        to={getHref(concern)}
                        aria-label={`View details for ${concern.ticketCode}`}
                        className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-[#2E3192] transition-colors hover:bg-gray-50"
                      >
                        View Details
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}