import { useCallback, useEffect, useState } from "react";
import { getResidentDashboard } from "../services/dashboard-api.js";

const EMPTY = { assignedUnit: null, announcements: [], activity: [], concerns: [] };

/* ---------------- Resident dashboard ----------------
 * Loads everything the resident dashboard shows with one request.
 *
 *   data      ResidentDashboard { announcements, activity, concerns }. Always lists, never
 *             undefined, so a card can be given its part while the request is still running.
 *   status    "loading" | "ready" | "error"
 *   error     the ApiError when status is "error", otherwise null
 *   reload()  load again, showing the loading state
 *
 * The request is cancelled if the page is left before it finishes.
 */
export function useResidentDashboard() {
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getResidentDashboard({ signal: controller.signal })
      .then((dashboard) => {
        setData(dashboard);
        setError(null);
        setStatus("ready");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err);
        setStatus("error");
      });

    return () => controller.abort();
  }, [reloadKey]);

  const reload = useCallback(() => {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }, []);

  return { data, status, error, reload };
}
