import { motion, AnimatePresence } from "framer-motion";
import { Search, ChevronDown } from "lucide-react";
import Sidebar from "#layouts/sidebar";
import Pagination from "#components/ui/pagination";
import { usePageTitle } from "#hooks/use-page-title";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell"
import { ADMIN_NAV } from "#features/dashboard";
import {
  ResidentsModals,
  ResidentsTable,
  ResidentsTabs,
  useResidentsAdmin
} from "#features/residents";

function ResidentsPanel() {
  const admin = useResidentsAdmin();
  const {
    pendingResidents,
    loading,
    error,
    search,
    handleSearchChange,
    activeTab,
    handleTabChange,
    page,
    setPage,
    totalPages,
    paginatedData,
    selected,
    allSelected,
    toggleAll,
    toggleOne,
    openReview,
    openEdit,
    setDeletingResident,
  } = admin;

  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">

      <ResidentsTabs
        activeTab={activeTab}
        pendingCount={pendingResidents.length}
        onTabChange={handleTabChange}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{
            opacity: 0,
            x: activeTab === "pending" ? 12 : -12,
          }}
          animate={{
            opacity: 1,
            x: 0,
          }}
          exit={{
            opacity: 0,
            x: activeTab === "pending" ? -12 : 12,
          }}
          transition={{
            duration: 0.2,
            ease: "easeOut",
          }}
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search by name or unit"
                  className="w-full rounded-full bg-white py-2 pl-9 pr-4 text-xs text-[#1A1A2E] outline-none placeholder:text-gray-400 focus:ring-2 focus:ring-[#2E3192]/10 sm:w-56"
                />
              </div>

              <button
                type="button"
                className="flex items-center justify-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs text-gray-500 shadow-sm hover:bg-gray-50"
              >
                Last 30 days
                <ChevronDown size={14} />
              </button>
            </div>
          </div>

          {activeTab === "pending" && (
            <div className="mb-4 rounded-2xl border border-[#F5D000]/40 bg-[#FFF9D9] px-4 py-3">
              <p className="text-xs leading-5 text-[#6F5B00]">
                These accounts are waiting for admin review. Check the applicant's
                information and submitted documents before approving the account.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
            >
              {error}
            </div>
          )}

          <ResidentsTable
            rows={paginatedData}
            activeTab={activeTab}
            loading={loading}
            selected={selected}
            allSelected={allSelected}
            toggleAll={toggleAll}
            toggleOne={toggleOne}
            onReview={openReview}
            onEdit={openEdit}
            onDelete={setDeletingResident}
          />

          <Pagination page={page} totalPages={totalPages} setPage={setPage} />
        </motion.div>
      </AnimatePresence>

      <ResidentsModals admin={admin} />
    </div>
  );
}

export default function ResidentsListPage() {
  usePageTitle("Admin");

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />} sticky>
      <DashboardHeader title="Residents" subtitle="Manage registered residents and review new account applications"/>
      <ResidentsPanel />
    </DashboardShell>
  );
}