import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { ADMIN_NAV } from "#features/dashboard";
import { AdminTicketDetails } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

export default function AdminConcernDetailsPage() {
  usePageTitle("Resident Concerns");

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader title="Resident Concerns" />
      <AdminTicketDetails />
    </DashboardShell>
  );
}
