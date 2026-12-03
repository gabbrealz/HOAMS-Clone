import { useCallback, useState } from "react";

/* ---------------- Edit history dialog ----------------
 *   viewing   { id, title } of the announcement whose history is open, or null
 *   open(a)   open the history of an announcement (any shape with `id` and `title`)
 *   close()
 */
export function useAnnouncementHistory() {
  const [viewing, setViewing] = useState(null);

  const open = useCallback((a) => setViewing({ id: a.id, title: a.title }), []);
  const close = useCallback(() => setViewing(null), []);

  return { viewing, open, close };
}
