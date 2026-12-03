import { useEffect, useState } from "react";
import { listAnnouncementVersions } from "../services/announcements-api.js";
import { formatDateTime } from "../utils.js";
import AnnouncementModal from "./announcement-modal";

function HistorySkeleton() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4 pb-5">
      <span className="sr-only">Loading edit history</span>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-gray-200 p-4">
          <div className="h-3 w-1/3 rounded bg-gray-200" />
          <div className="h-4 w-2/3 rounded bg-gray-200" />
          <div className="h-3 w-full rounded bg-gray-200" />
        </div>
      ))}
    </div>
  );
}

function HistoryModal({ announcement, onClose }) {
  const [result, setResult] = useState(null); // { versions } | { error: true }
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    listAnnouncementVersions(announcement.id)
      .then((versions) => !ignore && setResult({ versions }))
      .catch(() => !ignore && setResult({ error: true }));
    return () => {
      ignore = true;
    };
  }, [announcement.id, attempt]);

  const retry = () => {
    setResult(null);
    setAttempt((n) => n + 1);
  };

  const versions = result?.versions;

  return (
    <AnnouncementModal title="Edit history" onClose={onClose}>
      {!result && <HistorySkeleton />}

      {result?.error && (
        <div role="alert" className="pb-8 text-center">
          <p className="text-sm text-gray-700">
            We couldn't load the edit history. Please try again.
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-full border border-gray-800 px-5 py-2 text-sm text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Try again
          </button>
        </div>
      )}

      {versions && versions.length === 0 && (
        <p className="pb-8 text-center text-sm text-gray-600">
          <span className="font-medium text-[#1A1A2E]">{announcement.title}</span> hasn't been
          edited since it was published.
        </p>
      )}

      {versions && versions.length > 0 && (
        <div className="pb-5">
          <ol className="space-y-4">
            {versions.map((v, i) => (
              <li key={v.id} className="rounded-2xl border border-gray-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-gray-500">
                  <span>
                    Edited by <span className="font-medium text-[#1A1A2E]">{v.editedByName}</span>
                    {i === versions.length - 1 && (
                      <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                        Original
                      </span>
                    )}
                  </span>
                  <time dateTime={v.editedAt}>{formatDateTime(v.editedAt)}</time>
                </div>

                <h3 className="mt-2 text-sm font-medium text-[#1A1A2E]">{v.title}</h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  {v.categoryLabel} · {v.priorityLabel}
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700">
                  {v.content}
                </p>

                {v.imageUrls.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {v.imageUrls.map((url) => (
                      <li key={url}>
                        <img
                          src={url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 rounded-xl object-cover"
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </AnnouncementModal>
  );
}

// `history` is the result of useAnnouncementHistory().
export default function AnnouncementHistoryDialog({ history }) {
  const { viewing, close } = history;
  if (!viewing) return null;
  return <HistoryModal key={viewing.id} announcement={viewing} onClose={close} />;
}
