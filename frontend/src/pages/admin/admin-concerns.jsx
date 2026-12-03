import { useLocation, useNavigate } from "react-router-dom";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { ADMIN_NAV } from "#features/dashboard";
import { AdminTicketList, AdminResolvedTickets } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

const ALL_CONCERNS_PAGE = "/admin/concerns";
const RESOLVED_CONCERNS_PAGE = "/admin/concerns/resolved";

const isOnPath = (pathname, path) =>
  pathname === path || pathname.startsWith(`${path}/`);

function SectionButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-xl px-4 py-2 text-sm font-semibold transition",
        active
          ? "bg-[#2E3192] text-white"
          : "border border-gray-200 bg-white text-[#1A1A2E] hover:bg-[#F4F5FA]",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

export default function AdminConcernsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isResolved = isOnPath(pathname, RESOLVED_CONCERNS_PAGE);
  const isAll = isOnPath(pathname, ALL_CONCERNS_PAGE) && !isResolved;

  usePageTitle(isResolved ? "Resolved Resident Concerns" : "Resident Concerns");

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader title="Resident Concerns" />

      <div className="flex flex-wrap gap-2">
        <SectionButton
          active={isAll}
          onClick={() => navigate(ALL_CONCERNS_PAGE)}
        >
          All Concerns
        </SectionButton>

        <SectionButton
          active={isResolved}
          onClick={() => navigate(RESOLVED_CONCERNS_PAGE)}
        >
          Resolved Concerns
        </SectionButton>
      </div>

      {isResolved ? <AdminResolvedTickets /> : <AdminTicketList />}
    </DashboardShell>
  );
}