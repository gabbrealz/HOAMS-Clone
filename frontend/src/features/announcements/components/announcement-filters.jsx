import { useState } from "react";
import { PRIORITIES } from "../constants.js";
import { FilterIcon, SearchIcon, SortIcon } from "./icons";
import PriorityList from "./priority-list";

const toolbarBtn =
  "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

// Search + sort + priority filter (the 1/4 column). Shows first on small screens, where the
// priority filter collapses into an icon with a dropdown.
export default function AnnouncementFilters({
  query,
  onQueryChange,
  newestFirst,
  onToggleSort,
  priorities,
  onTogglePriority,
}) {
  const [filterOpen, setFilterOpen] = useState(false);

  return (
    <aside className="order-first space-y-4 lg:sticky lg:top-6 lg:order-none lg:col-span-1">
      <div className="flex items-center gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Search announcements</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
            <SearchIcon />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search"
            className="h-10 w-full rounded-xl border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </label>

        <button
          type="button"
          onClick={onToggleSort}
          className={toolbarBtn}
          aria-label={
            newestFirst
              ? "Sorted newest first. Switch to oldest first"
              : "Sorted oldest first. Switch to newest first"
          }
          title={newestFirst ? "Newest first" : "Oldest first"}
        >
          <SortIcon flipped={!newestFirst} />
        </button>

        <div
          className="relative lg:hidden"
          onKeyDown={(e) => e.key === "Escape" && setFilterOpen(false)}
        >
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            className={toolbarBtn}
            aria-label="Filter by priority"
            aria-haspopup="true"
            aria-expanded={filterOpen}
            title="Filter by priority"
          >
            <FilterIcon />
            {priorities.length !== PRIORITIES.length && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
            )}
          </button>

          {filterOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setFilterOpen(false)}
                aria-hidden="true"
              />
              <div
                role="group"
                aria-label="Filter by priority"
                className="absolute right-0 z-20 mt-2 w-52 rounded-xl bg-white p-3 shadow-lg"
              >
                <h2 className="mb-2 px-2 text-sm font-bold text-[#1A1A2E]">Priority</h2>
                <PriorityList selected={priorities} onToggle={onTogglePriority} />
              </div>
            </>
          )}
        </div>
      </div>

      <fieldset className="hidden rounded-2xl bg-white p-4 shadow-sm lg:block">
        <legend className="sr-only">Filter by priority</legend>
        <h2 className="mb-3 text-lg font-bold text-[#1A1A2E]" aria-hidden="true">
          Priority
        </h2>

        <PriorityList selected={priorities} onToggle={onTogglePriority} />
      </fieldset>
    </aside>
  );
}
