import { useLocation, useNavigate } from "react-router-dom";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { RESIDENT_NAV } from "#features/dashboard";
import { OngoingConcerns, ResolvedTickets, SubmitTicketForm } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

// Routes behind the three section buttons.
const CREATE_PAGE = "/resident/concern";
const ONGOING_PAGE = "/resident/tickets";
const RESOLVED_PAGE = "/resident/resolved";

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

export default function SubmitTicketPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isCreate = isOnPath(pathname, CREATE_PAGE);
  const isOngoing = isOnPath(pathname, ONGOING_PAGE);
  const isResolved = isOnPath(pathname, RESOLVED_PAGE);

  usePageTitle(
    isCreate ? "Create Concern Ticket" : isOngoing ? "Ongoing Concern Tickets" : "Resolved Concern Tickets"
  );

  return (
    <DashboardShell sidebar={<Sidebar items={RESIDENT_NAV} />}>
      <DashboardHeader
        title="Resident Concern"
        subtitle="Report something that needs attention"
      />

      <div className="flex flex-wrap gap-2">
        <SectionButton
          active={isCreate}
          onClick={() => navigate(CREATE_PAGE)}
        >
          Create Concern Ticket
        </SectionButton>

        <SectionButton
          active={isOngoing}
          onClick={() => navigate(ONGOING_PAGE)}
        >
          Ongoing Concern Tickets
        </SectionButton>

        <SectionButton
          active={isResolved}
          onClick={() => navigate(RESOLVED_PAGE)}
        >
          Resolved Concern Tickets
        </SectionButton>
      </div>

      {isResolved ? <ResolvedTickets /> : isOngoing ? <OngoingConcerns /> : <SubmitTicketForm />}
    </DashboardShell>
  );
}
