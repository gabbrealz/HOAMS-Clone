import { motion, AnimatePresence } from "framer-motion";
import { Search, ChevronDown } from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header"
import DashboardShell from "#layouts/dashboard-shell"
import {
  EditUserModal,
  UsersTable,
  useUsersAdmin
} from "#features/users"
import { USER_ADMIN_NAV } from "#features/dashboard"
import Pagination from "#components/ui/pagination";
import ConfirmDeleteModal from "#components/ui/confirm-delete-modal";
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";

function ResidentsPanel() {
  const {
    residents,
    isLoading,
    errorMessage,
    search,
    handleSearchChange,
    page,
    setPage,
    totalPages,
    paginatedData,
    selected,
    allSelected,
    toggleAll,
    toggleOne,
    editingRoleId,
    setEditingRoleId,
    updatingRoleId,
    updateRoles,
    editingResident,
    setEditingResident,
    updateResident,
    deletingResident,
    setDeletingResident,
    deleteResident,
    isDeleting,
  } = useUsersAdmin();

  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">
      {/* HEADER */}
      <div className="mb-5">
        <h2 className="text-lg font-bold text-[#1A1A2E]">Users</h2>
        <p className="mt-1 text-xs text-gray-500">
          Manage registered users, grant multi-role privileges, and review account records.
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key="residents-panel"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {/* SEARCH & FILTER */}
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
                  placeholder="Search by name or email"
                  className="w-full rounded-full bg-white py-2 pl-9 pr-4 text-xs text-[#1A1A2E] outline-none placeholder:text-gray-400 focus:ring-2 focus:ring-[#2E3192]/10 sm:w-64"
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

          {/* TABLE */}
          <UsersTable
            rows={paginatedData}
            isLoading={isLoading}
            errorMessage={errorMessage}
            selected={selected}
            allSelected={allSelected}
            toggleAll={toggleAll}
            toggleOne={toggleOne}
            editingRoleId={editingRoleId}
            setEditingRoleId={setEditingRoleId}
            updatingRoleId={updatingRoleId}
            updateRoles={updateRoles}
            onEdit={setEditingResident}
            onDelete={setDeletingResident}
          />

          {/* PAGINATION */}
          {!isLoading && residents.length > 0 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              setPage={setPage}
              disabledStyle="faded"
              pageSizeAs="button"
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* EDIT MODAL */}
      {editingResident && (
        <EditUserModal
          resident={editingResident}
          onClose={() => setEditingResident(null)}
          onSave={updateResident}
        />
      )}

      {/* DELETE MODAL */}
      {deletingResident && (
        <ConfirmDeleteModal
          resident={deletingResident}
          isSubmitting={isDeleting}
          onClose={() => setDeletingResident(null)}
          onConfirm={() => deleteResident(deletingResident.id)}
        />
      )}
    </div>
  );
}

export default function UserAdminListPage() {
  const { user } = useAuth();
  usePageTitle("Admin");

  return (
    <DashboardShell sidebar={<Sidebar items={USER_ADMIN_NAV} />}>
      <DashboardHeader name={user.firstName} />
      <ResidentsPanel />
    </DashboardShell>
  );
}
