import { useCallback, useEffect, useState } from "react";
import { getAnnouncement, toggleAnnouncementReact } from "../services/announcements-api.js";
import { ERROR_CODES } from "#services/errors";
import { useToast } from "#contexts/ToastContext";

/* ---------------- One announcement ----------------
 * Loads the full announcement for the reading view. Opening it while signed in also logs
 * a view for the user, and the returned viewCount already includes it.
 *
 *   status      "loading" | "ready" | "error"
 *   data        the Announcement, once ready
 *   notFound    true when the server says 404: the id doesn't exist, or the announcement is
 *               above the person's access level (the API answers the same for both)
 *   retry()     load again after an error
 *   replace(a)  put in a newer version of the announcement (after an edit)
 *   toggleReaction("like" | "love")
 */
export function useAnnouncementDetail(id) {
  const toast = useToast();
  const [result, setResult] = useState({ id: null, data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    getAnnouncement(id)
      .then((data) => {
        if (!ignore) setResult({ id, data, error: null });
      })
      .catch((error) => {
        if (!ignore) setResult({ id, data: null, error });
      });
    return () => {
      ignore = true;
    };
  }, [id, reloadKey]);

  // A result for another id (the person moved to a different announcement) counts as loading.
  const current = result.id === id ? result : null;
  const status = !current ? "loading" : current.error ? "error" : "ready";
  const notFound =
    current?.error?.code === ERROR_CODES.NOT_FOUND || current?.error?.status === 404;

  const retry = useCallback(() => {
    setResult({ id: null, data: null, error: null });
    setReloadKey((k) => k + 1);
  }, []);

  const replace = useCallback(
    (data) => setResult((prev) => (prev.id === id ? { id, data, error: null } : prev)),
    [id]
  );

  const toggleReaction = async (key) => {
    try {
      const res = await toggleAnnouncementReact(id, key); // { viewCount, react }
      setResult((prev) =>
        prev.id === id && prev.data ? { ...prev, data: { ...prev.data, ...res } } : prev
      );
    } catch (err) {
      toast.error(err, { fallback: "Couldn't update your reaction. Try again." });
    }
  };

  return { status, data: current?.data ?? null, notFound, retry, replace, toggleReaction };
}
