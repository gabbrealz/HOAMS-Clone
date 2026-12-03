import { AlertCircle } from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";

import {
  MyUnitsCard,
  RESIDENT_NAV,
  useResidentDashboard,
} from "#features/dashboard";

import { usePageTitle } from "#hooks/use-page-title";
import { getErrorMessage } from "#services/errors";

function DashboardError({ error, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-3xl bg-[#EEF0F7] p-6 text-center"
    >
      <AlertCircle size={24} className="mx-auto mb-2 text-red-600" />

      <p className="text-sm text-red-600">
        {getErrorMessage(error, "Couldn't load your unit information.")}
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

export default function ResidentUnitsPage() {
  usePageTitle("My Units");

  const { data, status, error, reload } = useResidentDashboard();
  const loading = status === "loading";

  return (
    <DashboardShell sidebar={<Sidebar items={RESIDENT_NAV} />}>
      <DashboardHeader
        title="My Units"
        subtitle="View the unit assigned to you"
      />

      {status === "error" ? (
        <DashboardError error={error} onRetry={reload} />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <MyUnitsCard
            unit={data.assignedUnit}
            loading={loading}
          />
        </div>
      )}
    </DashboardShell>
  );
}