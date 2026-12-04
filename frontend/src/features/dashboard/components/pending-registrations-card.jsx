import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import { PATHS } from "../data/nav-items.js";
import { formatShortDate } from "../utils.js";
import { SkeletonRows } from "./card-parts.jsx";

export default function PendingRegistrationsCard({
  registrations = [],
  loading = false,
}) {
  return (
    <div className="flex h-[420px] flex-col overflow-hidden rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#1A1A2E]">
          Pending Registrations
        </h2>

        <Link
          to={PATHS.adminResidents}
          className="shrink-0 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#2E3192] shadow-sm transition-colors hover:bg-[#E4E7F2]"
        >
          View All
        </Link>
      </div>

      {loading ? (
        <SkeletonRows count={3} className="h-16" />
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No pending registrations"
          description="New resident applications waiting for review will appear here."
        />
      ) : (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">
          {registrations.map((application) => {
            const fullName = [
              application.firstName,
              application.middleInitial,
              application.lastName,
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <div
                key={application.id}
                className="flex flex-col gap-3 rounded-2xl bg-white/70 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#1A1A2E]">
                    {fullName || "Unnamed applicant"}
                  </p>

                  <p className="truncate text-xs text-gray-500">
                    {application.email}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Submitted {formatShortDate(application.submittedAt)}
                  </p>
                </div>

                <Link
                  to={PATHS.adminResidents}
                  className="shrink-0 self-start rounded-full border border-[#2E3192]/20 bg-white px-4 py-2 text-xs font-medium text-[#2E3192] transition-colors hover:bg-[#E4E7F2] sm:self-center"
                >
                  Review Applications
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}