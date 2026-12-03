import { AlertCircle } from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header"
import DashboardShell from "#layouts/dashboard-shell"
import {
  AnnouncementsCard,
  ActivityCard,
  MyUnitsCard,
  ConcernsCard,
  RESIDENT_NAV,
  PATHS,
  useResidentDashboard,
} from "#features/dashboard"
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";
import { getErrorMessage } from "#services/errors";

const ticketPath = (id) => `${PATHS.residentOngoingTickets}/${encodeURIComponent(id)}`;

const announcementHref = (announcement) =>
  `${PATHS.announcementDetails}/${encodeURIComponent(announcement.id)}`;
const activityHref = (item) => ticketPath(item.ticketId);
const concernHref = (concern) => ticketPath(concern.id);

function DashboardError({ error, onRetry }) {
  return (
    <div role="alert" className="rounded-3xl bg-[#EEF0F7] p-6 text-center">
      <AlertCircle size={24} className="mx-auto mb-2 text-red-600" />
      <p className="text-sm text-red-600">
        {getErrorMessage(error, "Couldn't load your dashboard.")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 text-sm font-medium text-[#2E3192] hover:underline"
      >
        Try again
      </button>
    </div>
  );
}

export default function ResidentDashboard() {
  usePageTitle("Resident");
  const { user } = useAuth();
  const { data, status, error, reload } = useResidentDashboard();
  const loading = status === "loading";

  return (
    <DashboardShell sidebar={<Sidebar items={RESIDENT_NAV} />}>
      <DashboardHeader name={user.firstName} defaultName="Resident" />

      {status === "error" ? (
        <DashboardError error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <AnnouncementsCard
                announcements={data.announcements}
                loading={loading}
                getHref={announcementHref}
                moreHref={PATHS.residentAnnouncement}
              />
            </div>

            <div className="min-w-0">
              <ActivityCard
                activity={data.activity}
                loading={loading}
                getHref={activityHref}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="min-w-0">
              <MyUnitsCard
                unit={data.assignedUnit}
                loading={loading}
                moreHref={PATHS.residentUnits}
              />
            </div>

            <div className="min-w-0 lg:col-span-2">
              <ConcernsCard
                concerns={data.concerns}
                loading={loading}
                getHref={concernHref}
              />
            </div>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
