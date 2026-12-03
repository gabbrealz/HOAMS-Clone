import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

/* ---------------- Pagination ----------------
 * Two original variants are preserved via props:
 *
 *  disabledStyle
 *    "muted" (default, admin-list):   conditional "cursor-not-allowed text-gray-300"
 *    "faded" (userAd-list):           disabled:cursor-not-allowed disabled:opacity-40
 *
 *  pageSizeAs
 *    "label"  (default, admin-list):  static <div>10 / page</div>
 *    "button" (userAd-list):          <button> with ChevronDown, hover:bg-gray-50
 *
 * `setPage` is the useState setter (functional updates are used internally).
 * Callers keep their own render conditions (userAd-list hides it while loading/empty).
 */
const ARROW_CLASSES = {
  muted: (isDisabled) =>
    `flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
      isDisabled
        ? "cursor-not-allowed text-gray-300"
        : "text-gray-500 hover:bg-white"
    }`,
  faded: () =>
    "flex h-8 w-8 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40",
};

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function getPageWindow(page, total, siblings = 1) {
  if (total <= siblings * 2 + 5) return range(1, total);

  const left = Math.max(page - siblings, 1);
  const right = Math.min(page + siblings, total);
  const dotsLeft = left > 2;
  const dotsRight = right < total - 1;
  const edge = siblings * 2 + 3;

  if (!dotsLeft) return [...range(1, edge), "dots-r", total];
  if (!dotsRight) return [1, "dots-l", ...range(total - edge + 1, total)];
  return [1, "dots-l", ...range(left, right), "dots-r", total];
}

export default function Pagination({
  page,
  totalPages,
  setPage,
  disabledStyle = "muted",
  pageSizeAs = "label",
}) {
  const arrowClasses = ARROW_CLASSES[disabledStyle];

  return (
    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className={arrowClasses(page === 1)}
        >
          <ChevronLeft size={16} />
        </button>

        {getPageWindow(page, totalPages).map((n) =>
          typeof n === "string" ? (
            <span
              key={n}
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center text-xs text-gray-400"
            >
              …
            </span>
          ) : (
            <button
              type="button"
              key={n}
              onClick={() => setPage(n)}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                page === n
                  ? "bg-[#2E3192] text-white"
                  : "text-gray-500 hover:bg-white"
              }`}
            >
              {n}
            </button>
          )
        )}

        <button
          type="button"
          aria-label="Next page"
          disabled={page === totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className={arrowClasses(page === totalPages)}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {pageSizeAs === "button" ? (
        <button
          type="button"
          className="flex items-center justify-center gap-1.5 self-end rounded-full bg-white px-3.5 py-2 text-xs text-gray-500 shadow-sm hover:bg-gray-50 sm:self-auto"
        >
          10 / page
          <ChevronDown size={14} />
        </button>
      ) : (
        <div className="flex items-center justify-center gap-1.5 self-end rounded-full bg-white px-3.5 py-2 text-xs text-gray-500 shadow-sm sm:self-auto">
          10 / page
        </div>
      )}
    </div>
  );
}
