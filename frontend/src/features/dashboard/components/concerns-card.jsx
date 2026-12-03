import { Link } from "react-router-dom";
import { MessageSquareWarning } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import {
  CONCERNS,
  STATUS_STYLES,
  PRIORITY_STYLES,
} from "../data/dashboard-mock.js";
import { formatShortDate } from "../utils.js";
import { SkeletonRows } from "./card-parts.jsx";

const BADGE = "rounded-full px-2.5 py-1 text-xs font-medium";

/* concerns   DashboardConcern[] (see services/mappers.js)
 * loading    show placeholders instead of the table
 * getHref    (concern) => path of that concern's page. Without it the Action column is left out.
 */
export default function ConcernsCard({ concerns = CONCERNS, loading = false, getHref }) {
  const hasActions = Boolean(getHref);

  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold text-[#1A1A2E]">
        Concerns
      </h2>

      {loading ? (
        <SkeletonRows count={3} className="h-12" />
      ) : concerns.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No pending concerns"
          description="Concerns you submit that are still being handled will show up here."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[760px] border-collapse text-center text-sm">
            <thead>
              <tr className="whitespace-nowrap bg-[#2E3192] text-xs uppercase tracking-wide text-white">
                <th className="px-4 py-3 font-medium">Report ID</th>
                <th className="px-4 py-3 font-medium">Concern</th>
                <th className="px-4 py-3 font-medium">Submitted</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {hasActions && (
                  <th className="px-4 py-3 font-medium">Action</th>
                )}
              </tr>
            </thead>

            <tbody>
              {concerns.map((c, i) => (
                <tr
                  key={c.id}
                  className={i % 2 === 0 ? "bg-white" : "bg-[#F8F9FC]"}
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500">
                    {c.ticketCode}
                  </td>

                  {/* The cap sits on the text, not the cell: a long description can't widen the column, so the others keep their room. */}
                  <td className="px-4 py-3 text-[#1A1A2E]">
                    <p className="mx-auto max-w-72 truncate" title={c.descriptionPreview}>
                      {c.descriptionPreview}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                    {formatShortDate(c.createdAt)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {c.priority ? (
                      <span
                        className={`${BADGE} ${PRIORITY_STYLES[c.priority] ?? ""}`}
                      >
                        {c.priorityLabel}
                      </span>
                    ) : (
                      // Staff haven't triaged the ticket yet.
                      <span className="text-xs text-gray-400">Not set</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`${BADGE} ${STATUS_STYLES[c.status] ?? ""}`}
                    >
                      {c.statusLabel}
                    </span>
                  </td>

                  {hasActions && (
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link
                        to={getHref(c)}
                        aria-label={`View details for ${c.ticketCode}`}
                        className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-[#2E3192] transition-colors hover:bg-gray-50"
                      >
                        View Details
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
