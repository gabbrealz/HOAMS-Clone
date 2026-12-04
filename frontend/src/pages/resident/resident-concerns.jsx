import { Link, useLocation } from "react-router-dom";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { RESIDENT_NAV } from "#features/dashboard";
import { OngoingConcerns, ResolvedTickets, SubmitTicketForm } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

// Routes behind the three section tabs.
const CREATE_PAGE = "/resident/concern";
const ONGOING_PAGE = "/resident/tickets";
const RESOLVED_PAGE = "/resident/resolved";

const isOnPath = (pathname, path) =>
  pathname === path || pathname.startsWith(`${path}/`);

// `short` is shown on phones, `label` from the sm breakpoint up.
function SectionTab({ to, active, short, label }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={[
        "flex min-h-11 flex-1 items-center justify-center rounded-xl px-2 text-center text-sm font-semibold transition sm:flex-none sm:px-4",
        active
          ? "bg-[#2E3192] text-white shadow-sm"
          : "text-[#1A1A2E] hover:bg-white/70 sm:border sm:border-gray-200 sm:bg-white sm:hover:bg-[#F4F5FA]",
      ].join(" ")}
    >
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{label}</span>
    </Link>
  );
}

export default function SubmitTicketPage() {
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

      {/* Phones: one full-width segmented bar with short labels.
          sm+: separate buttons with the full labels. */}
      <nav
        aria-label="Concern sections"
        className="flex gap-1 rounded-2xl bg-[#EEF0F7] p-1 sm:gap-2 sm:bg-transparent sm:p-0"
      >
        <SectionTab to={CREATE_PAGE} active={isCreate} short="Create" label="Create Concern Ticket" />
        <SectionTab to={ONGOING_PAGE} active={isOngoing} short="Ongoing" label="Ongoing Concern Tickets" />
        <SectionTab to={RESOLVED_PAGE} active={isResolved} short="Resolved" label="Resolved Concern Tickets" />
      </nav>

      {/* Keeps content clear of the mobile bottom nav, same as the dashboard */}
      <div className="max-sm:pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {isResolved ? <ResolvedTickets /> : isOngoing ? <OngoingConcerns /> : <SubmitTicketForm />}
      </div>
    </DashboardShell>
  );
}