
import { motion } from "framer-motion";
import { Pencil, Trash2, MapPin } from "lucide-react";

import EmptyState from "#components/ui/empty-state";
import TableSkeleton from "#components/ui/table-skeleton";

const COLUMNS = [
  "PROPERTY ADDRESS",
  "OWNER",
  "OCCUPANCY STATUS",
  "DATE ADDED",
  "ACTION",
];

function formatDate(date) {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function PropertiesTable({
  rows,
  isLoading,
  errorMessage,
  onEdit,
  onDelete,
}) {
  return (
    <div className="overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-[#2E3192] text-xs uppercase tracking-wide text-white">
            {COLUMNS.map((column) => (
              <th key={column} className="px-3 py-3 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>

        {isLoading ? (
          <TableSkeleton columnsCount={COLUMNS.length} rowsCount={5} />
        ) : (
          <tbody>
            {errorMessage ? (
              <tr>
                <td
                  colSpan={COLUMNS.length}
                  className="bg-white py-8 text-center text-sm text-rose-600"
                >
                  {errorMessage}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="bg-white">
                  <EmptyState title="No properties found" />
                </td>
              </tr>
            ) : (
              rows.map((property, i) => (
                <motion.tr
                  key={property.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.15 }}
                  className={`transition-colors ${
                    i % 2 === 0 ? "bg-white" : "bg-[#F8F9FC]"
                  }`}
                >
                  {/* PROPERTY ADDRESS */}
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0F7] text-[#2E3192]">
                        <MapPin size={16} />
                      </div>

                      <span className="max-w-[260px] font-medium text-[#1A1A2E]">
                        {property.address || "No address provided"}
                      </span>
                    </div>
                  </td>

                  {/* OWNER */}
                  <td className="px-3 py-3.5">
                    <div>
                      <p className="font-medium text-[#1A1A2E]">
                        {property.ownerName || "Unassigned"}
                      </p>

                      {property.ownerEmail && (
                        <p className="mt-1 text-xs text-gray-400">
                          {property.ownerEmail}
                        </p>
                      )}
                    </div>
                  </td>

                  {/* OCCUPANCY STATUS */}
                  <td className="px-3 py-3.5">
                    <span className="inline-flex rounded-full bg-[#EEF0F7] px-3 py-1 text-xs font-medium capitalize text-[#2E3192]">
                      {property.occupancyStatusLabel ||
                        property.occupancyStatus ||
                        "Unknown"}
                    </span>
                  </td>

                  {/* DATE ADDED */}
                  <td className="whitespace-nowrap px-3 py-3.5 text-gray-500">
                    {formatDate(property.createdAt)}
                  </td>

                  {/* ACTION */}
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3 text-gray-400">
                      <button
                        type="button"
                        aria-label="Delete property"
                        onClick={() => onDelete(property)}
                        className="transition-colors hover:text-rose-600"
                      >
                        <Trash2 size={16} strokeWidth={1.75} />
                      </button>

                      <button
                        type="button"
                        aria-label="Edit property"
                        onClick={() => onEdit(property)}
                        className="transition-colors hover:text-[#2E3192]"
                      >
                        <Pencil size={16} strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        )}
      </table>
    </div>
  );
}
