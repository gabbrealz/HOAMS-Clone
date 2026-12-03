import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { RESIDENT_NAV } from "#features/dashboard";
import { ResolvedTickets } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

export default function ResidentResolvedTicketsPage() {
  usePageTitle("Resolved Concern Tickets");

  return (
    <DashboardShell sidebar={<Sidebar items={RESIDENT_NAV} />}>
      <DashboardHeader
        title="Resolved Concern Tickets"
        subtitle="View all your resolved and closed concerns"
      />
      <ResolvedTickets />
    </DashboardShell>
  );
}