import {
  AlertCircle,
  Clock3,
  House,
  Users,
} from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import {
  ADMIN_NAV,
  PATHS,
  StaffActivityCard,
  StaffConcernsCard,
  PendingRegistrationsCard,
  useStaffDashboard,
} from "#features/dashboard";
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";
import { getErrorMessage } from "#services/errors";

const concernHref = (concern) =>
  `${PATHS.adminConcerns}/${encodeURIComponent(concern.id)}`;

const activityHref = (item) => {
  if (item.ticket?.id) {
    return `${PATHS.adminConcerns}/${encodeURIComponent(item.ticket.id)}`;
  }

  if (item.announcement?.id) {
    return `${PATHS.announcementDetails}/${encodeURIComponent(item.announcement.id)}`;
  }

  return undefined;
};

function DashboardError({ error, onRetry }) {
  return (
    <div role="alert" className="rounded-3xl bg-[#EEF0F7] p-6 text-center">
      <AlertCircle size={24} className="mx-auto mb-2 text-red-600" />
      <p className="text-sm text-red-600">
        {getErrorMessage(error, "Unable to load dashboard data. Please try again.")}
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

function DashboardStat({ icon: Icon, label, value, description }) {
  return (
    <div className="h-full rounded-3xl bg-[#EEF0F7] p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-500">{label}</p>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2E3192]">
          <Icon size={19} />
        </div>
      </div>

      <p className="text-2xl font-bold tabular-nums text-[#1A1A2E]">
        {value}
      </p>

      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

export default function AdminDashboard() {
  usePageTitle("Admin");
  const { user } = useAuth();
  const { data, status, error, reload } = useStaffDashboard();
  const loading = status === "loading";

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader name={user?.firstName} defaultName="Admin" />

      {status === "error" ? (
        <DashboardError error={error} onRetry={reload} />
      ) : (
        <div className="mt-2 space-y-4 sm:mt-4 sm:space-y-6 max-sm:pb-[calc(6rem+env(safe-area-inset-bottom))]">
          {/* Row 1: Summary Stats */}
          <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardStat
              icon={Users}
              label="Total Residents"
              value={loading ? "—" : data.totalResidents.toLocaleString()}
              description="Registered residents"
            />

            <DashboardStat
              icon={House}
              label="Total Properties"
              value={loading ? "—" : data.totalProperties.toLocaleString()}
              description="Properties in the community"
            />

            <DashboardStat
              icon={Clock3}
              label="Ongoing Concerns"
              value={loading ? "—" : data.ongoingConcerns.length}
              description="Ongoing concerns returned"
            />

            <DashboardStat
              icon={Users}
              label="Pending Applications"
              value={loading ? "—" : data.pendingRegistrations.length}
              description="Applications returned"
            />
          </div>

          {/* Row 2: New Concerns (2/3) + Recent Activity (1/3) */}
          <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-4 lg:grid-cols-3">
            <div className="h-full min-w-0 lg:col-span-2">
              <StaffConcernsCard
                title="New Concerns"
                concerns={data.newConcerns}
                loading={loading}
                getHref={concernHref}
                emptyTitle="No new concerns"
                emptyDescription="Newly submitted concerns will appear here."
              />
            </div>

            <div className="h-full min-w-0">
              <StaffActivityCard
                activity={data.recentActivity}
                loading={loading}
                getHref={activityHref}
              />
            </div>
          </div>

          {/* Row 3: Pending Registrations (1/3) + Ongoing Concerns (2/3) */}
          <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-4 lg:grid-cols-3">
            <div className="h-full min-w-0">
              <PendingRegistrationsCard
                registrations={data.pendingRegistrations}
                loading={loading}
              />
            </div>

            <div className="h-full min-w-0 lg:col-span-2">
              <StaffConcernsCard
                title="Ongoing Concerns"
                concerns={data.ongoingConcerns}
                loading={loading}
                getHref={concernHref}
                emptyTitle="No ongoing concerns"
                emptyDescription="Concerns that are still being handled will appear here."
              />
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}