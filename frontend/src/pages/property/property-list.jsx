
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus} from "lucide-react";

import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";

import {
  PropertiesTable,
  PropertyFormModal,
  EditPropertyModal,
  DeletePropertyModal,
  usePropertiesAdmin,
} from "#features/properties";

import { ADMIN_NAV } from "#features/dashboard";
import Pagination from "#components/ui/pagination";
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";

function PropertiesPanel() {
  const {
    properties,
    isLoading,
    errorMessage,

    search,
    handleSearchChange,

    page,
    setPage,
    totalPages,
    paginatedData,

    editingProperty,
    setEditingProperty,
    deletingProperty,
    setDeletingProperty,

    saveProperty,
    removeProperty,

    isSaving,
    isDeleting,
  } = usePropertiesAdmin();

  const [showAddModal, setShowAddModal] = useState(false);

  return (
    <div className="rounded-3xl bg-[#EEF0F7] p-4 sm:p-6">

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key="properties-panel"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {/* SEARCH & ACTIONS */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by address or owner"
                className="w-full rounded-full bg-white py-2 pl-9 pr-4 text-xs text-[#1A1A2E] outline-none placeholder:text-gray-400 focus:ring-2 focus:ring-[#2E3192]/10 sm:w-64"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center justify-center gap-2 rounded-full bg-[#2E3192] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#242675]"
            >
              <Plus size={15} />
              Add Property
            </button>
          </div>

          {/* ERROR MESSAGE */}
          {errorMessage && !deletingProperty && (
            <div className="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-600">
              {errorMessage}
            </div>
          )}

          {/* TABLE */}
          <PropertiesTable
            rows={paginatedData}
            isLoading={isLoading}
            onEdit={setEditingProperty}
            onDelete={setDeletingProperty}
          />

          {/* PAGINATION */}
          {!isLoading && properties.length > 0 && (
            <div className="mt-4">
              <Pagination
                page={page}
                totalPages={totalPages}
                setPage={setPage}
                disabledStyle="faded"
                pageSizeAs="button"
              />
            </div>
          )}

          {!isLoading && properties.length === 0 && !errorMessage && (
            <p className="mt-3 text-center text-[10px] text-gray-400">
              No registered properties yet.
            </p>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ADD PROPERTY MODAL */}
      {showAddModal && (
        <PropertyFormModal
          property={null}
          onClose={() => setShowAddModal(false)}
          onSave={saveProperty}
          isSubmitting={isSaving}
        />
      )}

      {/* EDIT PROPERTY MODAL */}
      {editingProperty && (
        <EditPropertyModal
          property={editingProperty}
          onClose={() => setEditingProperty(null)}
          onSave={saveProperty}
          isSubmitting={isSaving}
        />
      )}

      {/* DELETE PROPERTY MODAL */}
      {deletingProperty && (
        <DeletePropertyModal
          property={deletingProperty}
          onClose={() => setDeletingProperty(null)}
          onConfirm={() => removeProperty(deletingProperty.id)}
          isSubmitting={isDeleting}
          errorMessage={errorMessage}
        />
      )}
    </div>
  );
}

export default function PropertyListPage() {
  const { user } = useAuth();

  usePageTitle("Properties");

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader title="Properties" subtitle="Manage registered properties, property owners, and occupancy records"/>
      <PropertiesPanel />
    </DashboardShell>
  );
}
