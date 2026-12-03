import { getPageList } from "../utils.js";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

const arrowBtn =
  "flex h-9 items-center gap-1 rounded-lg px-3 text-sm text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent";

// page / totalPages are 1-based. onChange receives the page to go to.
export default function AnnouncementPagination({ page, totalPages, onChange }) {
  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-wrap items-center justify-center gap-1"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        className={arrowBtn}
      >
        <ChevronLeftIcon />
        <span className="hidden sm:inline">Previous</span>
        <span className="sr-only sm:hidden">Previous page</span>
      </button>

      {getPageList(totalPages, page).map((item, i) =>
        item === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-gray-500" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={
              "h-9 min-w-9 rounded-lg px-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 " +
              (item === page
                ? "bg-indigo-600 font-medium text-white"
                : "text-gray-800 hover:bg-gray-100")
            }
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        className={arrowBtn}
      >
        <span className="hidden sm:inline">Next</span>
        <span className="sr-only sm:hidden">Next page</span>
        <ChevronRightIcon />
      </button>
    </nav>
  );
}
