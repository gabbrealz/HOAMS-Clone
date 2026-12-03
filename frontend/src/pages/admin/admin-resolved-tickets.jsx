import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { ADMIN_NAV } from "#features/dashboard";
import { AdminResolvedTickets } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

export default function AdminResolvedTicketsPage() {
  usePageTitle("Resolved Resident Concerns");

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader
        title="Resolved Resident Concerns"
        subtitle="View all resolved and closed concerns"
      />
      <AdminResolvedTickets />
    </DashboardShell>
  );
}