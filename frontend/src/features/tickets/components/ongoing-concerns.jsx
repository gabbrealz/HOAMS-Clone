import { useEffect, useState } from "react";
import { AlertCircle, Loader2, MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useToast } from "#contexts/ToastContext";
import { ONGOING_STATUSES, fetchAllTickets } from "../ticket-meta";
import TicketTable from "./ticket-table";
import TicketPagination from "./ticket-pagination";


const PAGE_SIZE = 10;

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <MessageSquare className="text-gray-300 mb-4" size={48} />
      <h3 className="text-lg font-semibold text-gray-900 mb-1">No ongoing concerns</h3>
      <p className="text-gray-500 mb-6">New concerns and tickets in progress will appear here.</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="animate-spin text-[#2E3192]" size={32} />
    </div>
  );
}

export default function OngoingConcerns() {
  const toast = useToast();
  const navigate = useNavigate();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const all = await fetchAllTickets();
        if (cancelled) return;
        setTickets(all.filter((ticket) => ONGOING_STATUSES.includes(ticket.status)));
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to fetch tickets:", err);
        setError(err.message || "Failed to load tickets");
        toast.error("Couldn't load your tickets. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reloadToken, toast]);

  const totalPages = Math.max(1, Math.ceil(tickets.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleTickets = tickets.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
  };

  return (
    <div>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <div className="p-6 text-center text-red-600">
          <AlertCircle size={24} className="mx-auto mb-2" />
          <p>{error}</p>
          <button
            onClick={() => setReloadToken((token) => token + 1)}
            className="mt-3 text-sm text-[#2E3192] hover:underline"
          >
            Try again
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {/* same list design as the admin concern list */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <TicketTable
              tickets={visibleTickets}
              actionLabel="View Full Details"
              showResident={false}
              onView={(ticketId) => navigate(`/resident/tickets/${ticketId}`)}
            />
          </div>

          <TicketPagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={PAGE_SIZE}
            total={tickets.length}
            noun="tickets"
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
}
