import {
  AlertCircle,
  Clock3,
  House,
  MessageSquareWarning,
  Users,
} from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";

import {
  ADMIN_NAV,
  PATHS,
  StaffActivityCard,
  StaffConcernsCard,
  PendingRegistrationsCard,
  useStaffDashboard,
} from "#features/dashboard";

function DashboardStat({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-5">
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
  const { user } = useAuth();
  const { data, status, error, reload } = useStaffDashboard();

  const loading = status === "loading";

  usePageTitle("Admin");

  const getConcernHref = (concern) =>
    `${PATHS.adminConcerns}/${encodeURIComponent(concern.id)}`;

  const getActivityHref = (item) => {
    if (item.ticket?.id) {
      return `${PATHS.adminConcerns}/${encodeURIComponent(item.ticket.id)}`;
    }

    if (item.announcement?.id) {
      return `${PATHS.announcementDetails}/${encodeURIComponent(item.announcement.id)}`;
    }

    return undefined;
  };

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <div className="max-sm:pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <DashboardHeader name={user?.firstName} defaultName="Admin" />

        {error && (
          <div
            role="alert"
            className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>
                {error.message || "Unable to load dashboard data. Please try again."}
              </p>
            </div>

            <button
              type="button"
              onClick={reload}
              className="self-start rounded-full bg-white px-4 py-2 text-xs font-medium text-rose-700 shadow-sm transition-colors hover:bg-rose-100 sm:self-center"
            >
              Try Again
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

        <div className="mt-5 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <StaffConcernsCard
              title="New Concerns"
              concerns={data.newConcerns}
              loading={loading}
              getHref={getConcernHref}
              emptyTitle="No new concerns"
              emptyDescription="Newly submitted concerns will appear here."
            />
          </div>

          <div className="min-w-0">
            <StaffActivityCard
              activity={data.recentActivity}
              loading={loading}
              getHref={getActivityHref}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="min-w-0">
            <PendingRegistrationsCard
              registrations={data.pendingRegistrations}
              loading={loading}
            />
          </div>

          <div className="min-w-0 lg:col-span-2">
            <StaffConcernsCard
              title="Ongoing Concerns"
              concerns={data.ongoingConcerns}
              loading={loading}
              getHref={getConcernHref}
              emptyTitle="No ongoing concerns"
              emptyDescription="Concerns that are still being handled will appear here."
            />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}