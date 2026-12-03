import { useRef } from "react";
import AnnouncementCard from "./announcement-card";
import AnnouncementFilters from "./announcement-filters";
import AnnouncementPagination from "./announcement-pagination";
import AnnouncementStyles from "./announcement-styles";

function LoadingSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mt-6 space-y-8">
      <span className="sr-only">Loading announcements</span>
      {[0, 1].map((i) => (
        <div key={i} className="flex animate-pulse flex-col gap-4 sm:flex-row sm:gap-6">
          <div className="h-48 w-full shrink-0 rounded-3xl bg-gray-200 sm:h-44 sm:w-56" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-1/3 rounded bg-gray-200" />
            <div className="h-5 w-2/3 rounded bg-gray-200" />
            <div className="h-4 w-full rounded bg-gray-200" />
            <div className="h-4 w-4/5 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Announcement board ----------------
 * The list page: 3/4 announcements, 1/4 search + filters (they stack on small screens).
 * Both roles' pages use it; they only differ in what they pass in.
 *
 *   list           the result of useAnnouncementList()
 *   headerAction   shown beside the "Recent Announcements" heading (staff: the New button)
 *   renderActions  (announcement) => node for the top right corner of each card (the ellipsis menu)
 *   emptyText      what to say when there are no announcements at all
 *   replacement    when given, shown in the panel instead of the list (staff: the editor,
 *                  when FORM_STYLE is "page")
 */
export default function AnnouncementBoard({
  list,
  headerAction,
  renderActions,
  emptyText = "There are no announcements right now.",
  replacement = null,
}) {
  const panelRef = useRef(null);
  const {
    status,
    reload,
    items,
    visible,
    paged,
    currentPage,
    totalPages,
    direction,
    goToPage,
    query,
    setQuery,
    newestFirst,
    toggleSort,
    priorities,
    togglePriority,
  } = list;

  const changePage = (n) => {
    if (n === currentPage) return;
    goToPage(n);
    panelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <section className="grid w-full max-w-none grid-cols-1 items-start gap-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:grid-cols-4 lg:pb-20">
      {/* Announcements (3/4) */}
      <div
        ref={panelRef}
        className="scroll-mt-4 overflow-hidden rounded-3xl bg-white p-5 shadow-sm sm:p-8 lg:col-span-3"
      >
        {replacement ?? (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#1A1A2E]">Recent Announcements</h2>
              {headerAction}
            </div>

            {status === "loading" && <LoadingSkeleton />}

            {status === "error" && (
              <div role="alert" className="py-10 text-center">
                <p className="text-sm text-gray-700">
                  We couldn't load the announcements. Please try again.
                </p>
                <button
                  type="button"
                  onClick={reload}
                  className="mt-4 rounded-full border border-gray-800 px-5 py-2 text-sm text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Try again
                </button>
              </div>
            )}

            {status === "ready" && (
              <>
                {/* key={currentPage} remounts the list so the slide-in plays on every page change */}
                <ul
                  key={currentPage}
                  className={
                    "mt-6 space-y-8 " +
                    (direction > 0
                      ? "announce-enter-next"
                      : direction < 0
                        ? "announce-enter-prev"
                        : "")
                  }
                >
                  {visible.length === 0 && (
                    <li className="py-10 text-center text-sm text-gray-600">
                      {items.length === 0
                        ? emptyText
                        : "No announcements match your search or filter."}
                    </li>
                  )}

                  {paged.map((a) => (
                    <AnnouncementCard
                      key={a.id}
                      announcement={a}
                      actions={renderActions?.(a)}
                    />
                  ))}
                </ul>

                {totalPages > 1 && (
                  <AnnouncementPagination
                    page={currentPage}
                    totalPages={totalPages}
                    onChange={changePage}
                  />
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Search + priority filter (1/4). Shows first on small screens. */}
      <AnnouncementFilters
        query={query}
        onQueryChange={setQuery}
        newestFirst={newestFirst}
        onToggleSort={toggleSort}
        priorities={priorities}
        onTogglePriority={togglePriority}
      />

      <AnnouncementStyles />
    </section>
  );
}
