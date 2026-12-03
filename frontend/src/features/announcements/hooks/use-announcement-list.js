import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listAnnouncements } from "../services/announcements-api.js";
import { PAGE_SIZE, PRIORITIES } from "../constants.js";
import { priorityKey } from "../utils.js";

const ALL_PRIORITIES = PRIORITIES.map((p) => p.value);
const MAX_PAGES = 10;

// The server returns at most 200 per page and has no search, filter or ordering params,
// so every page is loaded once and searched, filtered, sorted and paged in the browser.
async function fetchAllAnnouncements() {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await listAnnouncements({ page, pageSize: 200 });
    all.push(...res.items);
    if (!res.hasNext) break;
  }
  return all;
}

// ?priority= is left out when every priority is shown, "none" when none is.
const readPriorities = (raw) => {
  if (raw === null) return ALL_PRIORITIES;
  if (raw === "none") return [];
  const picked = raw.split(",").filter((value) => ALL_PRIORITIES.includes(value));
  return picked.length ? picked : ALL_PRIORITIES;
};

/* ---------------- Announcement list ----------------
 * Loads the announcements the signed-in person may see and manages how the board shows them.
 *
 * The search text, sort order, priority filter and page live in the URL (?q=, ?sort=oldest,
 * ?priority=, ?page=), so opening an announcement and pressing Back returns to the same view.
 * Only values that differ from the defaults are written, and they replace the current history
 * entry instead of adding one.
 *
 *   status        "loading" | "ready" | "error"
 *   reload()      load again, showing the loading state
 *   refresh()     load again quietly, keeping the list on screen (after a save or delete)
 *   direction     1 / -1 / 0: which way the page-change animation slides
 */
export function useAnnouncementList() {
  const [params, setParams] = useSearchParams();

  const [query, setQueryText] = useState(() => params.get("q") ?? "");
  const newestFirst = params.get("sort") !== "oldest";
  const priorityParam = params.get("priority");
  const priorities = useMemo(() => readPriorities(priorityParam), [priorityParam]);
  const requestedPage = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);

  const [direction, setDirection] = useState(0);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    fetchAllAnnouncements()
      .then((list) => {
        if (ignore) return;
        setItems(list);
        setStatus("ready");
      })
      .catch(() => {
        if (!ignore) setStatus("error");
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => {
    setStatus("loading");
    setReloadKey((k) => k + 1);
  }, []);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  // Sets or clears (null) URL params. Changing anything but the page goes back to page 1.
  const update = useCallback(
    (changes, { keepPage = false } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === null) next.delete(key);
            else next.set(key, value);
          }
          if (!keepPage) next.delete("page");
          return next;
        },
        { replace: true }
      );
      setDirection(0);
    },
    [setParams]
  );

  // The input follows local state so typing is never held up by the router.
  const setQuery = (value) => {
    setQueryText(value);
    update({ q: value.trim() ? value : null });
  };

  const toggleSort = () => update({ sort: newestFirst ? "oldest" : null });

  const togglePriority = (value) => {
    const next = priorities.includes(value)
      ? priorities.filter((p) => p !== value)
      : [...priorities, value];
    update({
      priority:
        next.length === ALL_PRIORITIES.length ? null : next.length === 0 ? "none" : next.join(","),
    });
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter(
        (a) =>
          priorities.includes(priorityKey(a.priorityLabel)) &&
          (!q ||
            a.title.toLowerCase().includes(q) ||
            a.contentSummary.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const byDate = new Date(a.updatedAt) - new Date(b.updatedAt);
        return newestFirst ? -byDate : byDate;
      });
  }, [items, query, priorities, newestFirst]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const paged = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const goToPage = (n) => {
    if (n < 1 || n > totalPages || n === currentPage) return;
    update({ page: n > 1 ? String(n) : null }, { keepPage: true });
    setDirection(n > currentPage ? 1 : -1);
  };

  const showFirstPage = () => update({ page: null }, { keepPage: true });

  return {
    items,
    status,
    reload,
    refresh,
    query,
    setQuery,
    newestFirst,
    toggleSort,
    priorities,
    togglePriority,
    visible,
    paged,
    currentPage,
    totalPages,
    goToPage,
    showFirstPage,
    direction,
  };
}
