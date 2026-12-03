import { useCallback, useEffect, useState } from "react";
import { getStaffDashboard } from "../services/dashboard-api.js";

const EMPTY_DASHBOARD = {
  totalResidents: 0,
  totalProperties: 0,
  ongoingConcerns: [],
  newConcerns: [],
  pendingRegistrations: [],
  recentActivity: [],
};

export function useStaffDashboard() {
  const [data, setData] = useState(EMPTY_DASHBOARD);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getStaffDashboard({ signal: controller.signal })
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

  return {
    data,
    status,
    error,
    reload,
  };
}