import { formatDateTime } from "../ticket-meta";
import { StatusBadge } from "./ticket-status";

/* One update entry in a ticket timeline: author, date, status badge, remarks,
 * attachment thumbnails (open in a new tab). Renders only the list; callers
 * handle empty states. `updates` order is preserved (API returns oldest first). */
export default function TicketTimeline({ updates }) {
  return (
    <div className="space-y-3">
      {(updates ?? []).map((update) => (
        <div key={update.id} className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="font-medium text-sm text-[#1A1A2E]">{update.authorName}</span>
                <span className="text-xs text-gray-500">{formatDateTime(update.createdAt)}</span>
                <StatusBadge status={update.status} label={update.statusLabel} />
              </div>
              {update.remarks && (
                <p className="whitespace-pre-wrap text-sm text-gray-700">{update.remarks}</p>
              )}
              {(update.attachments ?? []).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {update.attachments.map((attachment) => (
                    <a
                      key={attachment.id}
                      href={attachment.url}
                      target="_blank"
                      rel="noreferrer"
                      className="relative h-20 w-20 rounded-lg border border-gray-300 overflow-hidden"
                    >
                      <img
                        src={attachment.url}
                        alt={`Update attachment ${attachment.id}`}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
