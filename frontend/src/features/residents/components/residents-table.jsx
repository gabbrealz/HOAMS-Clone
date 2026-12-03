import { Trash2, Pencil, Eye } from "lucide-react";
import Avatar from "#components/ui/avatar";
import { RoleBadge } from "#features/users";
import EmptyState from "#components/ui/empty-state";
import TableSkeleton from "#components/ui/table-skeleton";
import { getNormalizedDate } from "#utils/date";
import { getFullName } from "#utils/person";

const COLUMNS = [
  "RESIDENT NAME",
  "EMAIL ADDRESS",
  "ADDRESS",
  "DATE REGISTERED",
  "PHONE",
  "ROLE",
  "ACTION",
];

const getRoles = (resident, activeTab) =>
  activeTab === "residents" &&
  Array.isArray(resident.roles) &&
  resident.roles.length > 0
    ? resident.roles
    : ["resident"];

export default function ResidentsTable({
  rows, activeTab, loading, selected, allSelected, toggleAll, toggleOne, onReview, onEdit, onDelete
}) {
  return (
    <div className="overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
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

        {loading ? (
          <TableSkeleton columnsCount={8} rowsCount={5} />
        ) : (
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 1} className="bg-white">
                  <EmptyState
                    title={activeTab === "pending" ? "No pending applications" : "No residents found"}
                  />
                </td>
              </tr>
            )}
            {rows.map((resident, i) => {
              const isSelected = selected.includes(resident.id);

              return (
                <tr
                  key={resident.id}
                  className={`transition-colors ${
                    isSelected
                      ? "bg-[#E4E7F2]"
                      : i % 2 === 0
                      ? "bg-white"
                      : "bg-[#F8F9FC]"
                  }`}
                >
                  <td className="px-5 py-3.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleOne(resident.id)}
                      className="h-4 w-4 rounded accent-[#2E3192]"
                    />
                  </td>

                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar person={resident} />
                      <span className="whitespace-nowrap font-medium text-[#1A1A2E]">
                        {getFullName(resident)}
                      </span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                    {resident.email}
                  </td>

                  <td className="px-3 py-3.5 text-gray-500">
                    <div className="max-w-[220px] break-words">
                      {resident.unit?.address}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                    {getNormalizedDate(
                      activeTab === "residents"
                        ? resident.createdAt
                        : resident.submittedAt
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                    {resident.phone}
                  </td>

                  <td className="px-3 py-3.5">
                    <div className="flex flex-col gap-1">
                      {getRoles(resident, activeTab).map((role) => (
                        <RoleBadge key={role} role={role} />
                      ))}
                    </div>
                  </td>

                  <td className="px-3 py-3.5">
                    {activeTab === "pending" ? (
                      <button
                        type="button"
                        onClick={() => onReview(resident)}
                        className="flex items-center gap-1.5 rounded-full bg-[#2E3192] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#252878]"
                      >
                        <Eye size={14} strokeWidth={2} />
                        Review
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 text-gray-400">
                        <button
                          type="button"
                          aria-label="Edit"
                          onClick={() => onEdit(resident)}
                          className="transition-colors hover:text-[#2E3192]"
                        >
                          <Pencil size={16} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete"
                          onClick={() => onDelete(resident)}
                          className="transition-colors hover:text-rose-600"
                        >
                          <Trash2 size={16} strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        )}
      </table>
    </div>
  );
}