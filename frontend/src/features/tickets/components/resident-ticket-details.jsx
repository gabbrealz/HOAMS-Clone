import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Clock, Loader2, /* Trash2, */ X } from "lucide-react";

// import ConfirmDeleteTicketModal from "#components/ui/confirm-delete-ticket-modal";
import { useToast } from "#contexts/ToastContext";
import { /* deleteTicket, */ getTicket } from "../services/tickets-api";
import { PRIORITY_LABELS, STATUS_LABELS, categoryLabel, formatDateTime } from "../ticket-meta";
import { HighPriorityMarker } from "./ticket-status";
import AttachmentCarousel from "./attachment-carousel";
import TicketTimeline from "./ticket-timeline";

const CONCERNS_BASE = "/resident/tickets";

const inputClass =
  "w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#1A1A2E] outline-none transition focus:ring-2 focus:border-[#2E3192] focus:ring-[#2E3192]/10";

const cardClass = "rounded-xl bg-gray-200 p-4 sm:p-5";
const smallButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#1A1A2E] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";

export default function ResidentTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const data = await getTicket(id);
        if (cancelled) return;
        setTicket(data);
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to fetch ticket:", err);
        if (err?.status === 404) {
          setNotFound(true);
        } else {
          setError(err.message || "Failed to load this concern");
          toast.error("Couldn't load the concern details. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken, toast]);

  const goBack = () => navigate(CONCERNS_BASE);

  // Delete modal state - COMMENTED OUT
  // const [deleting, setDeleting] = useState(false);
  // const [isDeleting, setIsDeleting] = useState(false);

  // const handleDelete = async () => {
  //   if (!ticket || isDeleting) return;
  //
  //   setIsDeleting(true);
  //   try {
  //     await deleteTicket(ticket.id);
  //     toast.success("Concern ticket deleted.");
  //     setDeleting(false);
  //     navigate(CONCERNS_BASE);
  //   } catch (err) {
  //     console.error("Failed to delete ticket:", err);
  //     toast.error(err, { fallback: "Couldn't delete the concern ticket. Try again." });
  //   } finally {
  //     setIsDeleting(false);
  //   }
  // };

  return (
    <div className="flex flex-col gap-4">
      {/* Back button */}
      <button
        type="button"
        onClick={goBack}
        aria-label="Back to concerns"
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-200 text-[#1A1A2E] transition hover:bg-gray-300"
      >
        <ArrowLeft size={18} />
      </button>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl bg-gray-200 py-16">
          <Loader2 className="animate-spin text-[#2E3192]" size={32} />
        </div>
      ) : notFound ? (
        <div className="rounded-xl bg-gray-200 p-6 text-center">
          <X size={24} className="mx-auto mb-2 text-red-600" />
          <p className="text-[#1A1A2E]">This concern ticket couldn't be found.</p>
          <button type="button" onClick={goBack} className={`${smallButtonClass} mt-3`}>
            Back to concerns
          </button>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-gray-200 p-6 text-center text-red-600">
          <X size={24} className="mx-auto mb-2" />
          <p>{error}</p>
          <button type="button" onClick={() => setReloadToken((t) => t + 1)} className={`${smallButtonClass} mt-3`}>
            Try again
          </button>
        </div>
      ) : ticket ? (
        <>
          {/* CARD A: Ticket Details */}
          <section className={cardClass} aria-label="Ticket">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {ticket.priority === "high" && <HighPriorityMarker />}
                <p className="text-sm text-[#1A1A2E]">
                  Report ID: {ticket.ticketCode}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-gray-500">{formatDateTime(ticket.createdAt)}</span>

                {/* read-only displays, not dropdowns */}
                <div className="min-w-[7rem]">
                  <span className="mb-1 block text-xs font-semibold text-gray-600">Current Status</span>
                  <p className={`${inputClass} py-1.5 bg-gray-100 text-gray-700`}>
                    {STATUS_LABELS[ticket.status] || ticket.status}
                  </p>
                </div>

                <div className="min-w-[8rem]">
                  <span className="mb-1 block text-xs font-semibold text-gray-600">Priority Level</span>
                  <p className={`${inputClass} py-1.5 bg-gray-100 text-gray-700`}>
                    {ticket.priority ? PRIORITY_LABELS[ticket.priority] : "Not set"}
                  </p>
                </div>
              </div>
            </div>

            <h2 className="mt-3 text-base font-bold text-[#1A1A2E]">
              {ticket.categoryLabel || categoryLabel(ticket.category) || "Awaiting review"}
            </h2>

            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{ticket.description}</p>

            <div className="mt-4">
              <AttachmentCarousel attachments={ticket.attachments ?? []} />
            </div>
          </section>

          {/* CARD B: Case Timeline */}
          <section className={cardClass} aria-label="Case Timeline">
            <h3 className="mb-3 text-base font-bold text-[#1A1A2E]">Case Timeline</h3>

            {(ticket.updates ?? []).length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Clock size={32} className="mx-auto mb-2 text-gray-300" />
                <p className="text-sm">No updates yet. Staff will add updates as they work on your concern.</p>
              </div>
            ) : (
              <TicketTimeline updates={ticket.updates} />
            )}
          </section>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Delete button - COMMENTED OUT
            <button
              type="button"
              onClick={() => setDeleting(true)}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 size={15} strokeWidth={1.75} />
              Delete Ticket
            </button>
            */}
          </div>
        </>
      ) : null}

      {/* Delete confirmation modal - COMMENTED OUT
      <ConfirmDeleteTicketModal
        ticket={deleting ? ticket : null}
        title="Delete Concern Ticket"
        description="This action cannot be undone and will permanently remove the ticket and all its history."
        isSubmitting={isDeleting}
        onClose={() => setDeleting(false)}
        onConfirm={handleDelete}
        showResidentName={false}
        highlightTicket
      />
      */}
    </div>
  );
}