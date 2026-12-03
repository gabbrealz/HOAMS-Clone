import { StatusBadge, PriorityBadge } from "./ticket-status";
import { formatSubmitted } from "../ticket-meta";

/* Concern-ticket table. Used by the admin list. Parent handles pagination. */

function TicketRow({ ticket, onView, actionLabel, showResident }) {
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <div className="font-mono text-sm text-[#2E3192]">{ticket.ticketCode}</div>
        <div className="text-sm text-gray-500 line-clamp-1 mt-0.5">
          {ticket.descriptionPreview ?? ticket.description}
        </div>
      </td>
      {/* resident name only for staff lists; em dash when empty */}
      {showResident && <td className="px-4 py-3 text-sm text-gray-600">{ticket.resident?.name || "—"}</td>}
      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">{ticket.categoryLabel || "—"}</td>
      <td className="px-4 py-3">
        <StatusBadge status={ticket.status} label={ticket.statusLabel} />
      </td>
      <td className="px-4 py-3">
        {ticket.priority ? (
          <PriorityBadge priority={ticket.priority} />
        ) : (
          <span className="text-sm text-gray-400">Not set</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
        {formatSubmitted(ticket.createdAt)}
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onView(ticket.id);
          }}
          className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#2E3192] bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          aria-label={`${actionLabel} for ${ticket.ticketCode}`}
        >
          {actionLabel}
        </button>
      </td>
    </tr>
  );
}

export default function TicketTable({ tickets, onView, actionLabel = "View Details", showResident = true }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Ticket</th>
            {showResident && <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Resident</th>}
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Category</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Submitted</th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {tickets.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} onView={onView} actionLabel={actionLabel} showResident={showResident} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
