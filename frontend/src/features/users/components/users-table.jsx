import { useRef } from "react";
import { motion } from "framer-motion";
import { Trash2, Pencil } from "lucide-react";
import EmptyState from "#components/ui/empty-state";
import TableSkeleton from "#components/ui/table-skeleton";
import Avatar from "#components/ui/avatar";
import MultiRoleDropdown from "./multi-role-dropdown.jsx";
import RoleBadges from "./role-badges.jsx";
import { getFullName } from "#utils/person";

const COLUMNS = [
  "FULL NAME",
  "EMAIL",
  "PHONE",
  "ROLE",
  "ACTION",
];

function RoleCell({ resident, isEditing, isUpdating, onToggle, onSave, onClose }) {
  const anchorRef = useRef(null);

  return (
    <>
      <div ref={anchorRef} className="inline-block">
        <RoleBadges
          roles={resident.roles}
          isEditing={isEditing}
          isUpdating={isUpdating}
          onClick={onToggle}
        />
      </div>

      {isEditing && (
        <MultiRoleDropdown
          anchorRef={anchorRef}
          currentRoles={resident.roles}
          isUpdating={isUpdating}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </>
  );
}

export default function UsersTable({
  rows,
  isLoading,
  errorMessage,
  selected,
  allSelected,
  toggleAll,
  toggleOne,
  editingRoleId,
  setEditingRoleId,
  updatingRoleId,
  updateRoles,
  onEdit,
  onDelete,
}) {
  return (
    <div className="overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-[#2E3192] text-xs uppercase tracking-wide text-white">
            <th className="w-10 px-5 py-3">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-4 w-4 rounded accent-[#F5D000]"
              />
            </th>
            {COLUMNS.map((column) => (
              <th key={column} className="px-3 py-3 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>

        {isLoading ? (
          <TableSkeleton columnsCount={COLUMNS.length + 1} rowsCount={5} />
        ) : (
          <tbody>
            {errorMessage ? (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="bg-white py-8 text-center text-rose-600 text-sm">
                  {errorMessage}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="bg-white">
                  <EmptyState title="No users found" />
                </td>
              </tr>
            ) : (
              rows.map((resident, i) => {
                const isSelected = selected.includes(resident.id);
                const isEditingRole = editingRoleId === resident.id;
                const isUpdatingRole = updatingRoleId === resident.id;

                return (
                  <motion.tr
                    key={resident.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.15 }}
                    className={`transition-colors ${
                      isSelected
                        ? "bg-[#E4E7F2]"
                        : i % 2 === 0
                        ? "bg-white"
                        : "bg-[#F8F9FC]"
                    }`}
                  >
                    {/* CHECKBOX */}
                    <td className="px-5 py-3.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleOne(resident.id)}
                        className="h-4 w-4 rounded accent-[#2E3192]"
                      />
                    </td>

                    {/* NAME */}
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar person={resident} />
                        <span className="whitespace-nowrap font-medium text-[#1A1A2E]">
                          {getFullName(resident)}
                        </span>
                      </div>
                    </td>

                    {/* EMAIL */}
                    <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                      {resident.email}
                    </td>

                    {/* PHONE */}
                    <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                      {resident.phone || "-"}
                    </td>

                    {/* MULTI-ROLE DROPDOWN */}
                    <td className="px-3 py-3.5">
                      <RoleCell
                        resident={resident}
                        isEditing={isEditingRole}
                        isUpdating={isUpdatingRole}
                        onToggle={() => setEditingRoleId(isEditingRole ? null : resident.id)}
                        onSave={(newRoles) => updateRoles(resident.id, newRoles)}
                        onClose={() => setEditingRoleId(null)}
                      />
                    </td>

                    {/* ACTION */}
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-3 text-gray-400">
                        <button
                          type="button"
                          aria-label="Delete"
                          onClick={() => onDelete(resident)}
                          className="transition-colors hover:text-rose-600"
                        >
                          <Trash2 size={16} strokeWidth={1.75} />
                        </button>

                        <button
                          type="button"
                          aria-label="Edit"
                          onClick={() => onEdit(resident)}
                          className="transition-colors hover:text-[#2E3192]"
                        >
                          <Pencil size={16} strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                );
              })
            )}
          </tbody>
        )}
      </table>
    </div>
  );
}