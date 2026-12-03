import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { RESIDENT_NAV } from "#features/dashboard";
import { ResidentTicketDetails } from "#features/tickets";
import { usePageTitle } from "#hooks/use-page-title";

export default function ResidentTicketDetailsPage() {
  usePageTitle("Ticket Details");

  return (
    <DashboardShell sidebar={<Sidebar items={RESIDENT_NAV} />}>
      <DashboardHeader title="Ticket Details" />
      <ResidentTicketDetails />
    </DashboardShell>
  );
}