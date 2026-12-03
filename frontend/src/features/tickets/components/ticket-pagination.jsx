import { ChevronLeft, ChevronRight } from "lucide-react";

/* Pagination footer. "Showing X to Y of N {noun}", prev/next, "Page X of Y".
 * Rendered only when total > pageSize. `className` styles the footer container. */
export default function TicketPagination({
  currentPage,
  totalPages,
  pageSize,
  total,
  noun = "tickets",
  onPageChange,
  className = "",
}) {
  if (total <= pageSize) return null;

  const from = ((currentPage - 1) * pageSize) + 1;
  const to = Math.min(currentPage * pageSize, total);

  return (
    <div className={["flex items-center justify-between", className].join(" ").trim()}>
      <div className="text-sm text-gray-600">
        Showing {from} to {to} of {total} {noun}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft size={16} className="inline" />
        </button>
        <span className="px-3 py-1.5 text-sm font-medium text-gray-700">
          Page {currentPage} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronRight size={16} className="inline" />
        </button>
      </div>
    </div>
  );
}
