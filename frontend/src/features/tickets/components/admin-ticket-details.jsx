import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
  /* Trash2, */
  Upload,
  X,
} from "lucide-react";

import FieldError, {
  FIELD_ERROR_INPUT_CLASS,
  fieldErrorProps,
  hasErrors,
} from "#components/ui/field-error";
// import ConfirmDeleteTicketModal from "#components/ui/confirm-delete-ticket-modal";
import { useFormErrors } from "#hooks/use-form-errors";
import { useToast } from "#contexts/ToastContext";
import { getTicket, updateTicket, /* deleteTicket */ } from "../services/tickets-api";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  PRIORITY_LABELS,
  STAFF_STATUS_OPTIONS,
  STATUS_LABELS,
  formatDate,
} from "../ticket-meta";
import { HighPriorityMarker } from "./ticket-status";
import AttachmentCarousel from "./attachment-carousel";
import TicketTimeline from "./ticket-timeline";

const CONCERNS_BASE = "/admin/concerns";
const MAX_REMARKS = 5000;
const MAX_ATTACHMENTS = 5; // files
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB each
const ACCEPTED_TYPES = ["image/jpeg", "image/png"];
const RESOLUTION_REMARKS_MSG = "Resolution remarks are required to mark a ticket as resolved.";
const FIELDS = ["remarks", "status", "category", "priority"];
const AI_TAG = " (AI-suggested)";

// Shown in the bylaw box while there is no AI result to list.
const BYLAW_PLACEHOLDERS = {
  pending: "AI analysis is queued...",
  running: "AI analysis is in progress...",
  failed: "AI analysis failed. No bylaw reference available.",
  skipped: "AI analysis was turned off for this ticket.",
};
const DEFAULT_BYLAW_PLACEHOLDER = "No bylaw reference available yet";

// Each passage the AI relied on, as separate lines: document title, section ref, section title.
// Passages are separated by a blank line. The title is skipped when the ref already contains it.
function formatBylaws(result) {
  if (!result) return "";
  if (result.noRelevantSection || result.passages.length === 0) {
    return "No relevant bylaw section found.";
  }
  return result.passages
    .map(({ documentTitle, sectionRef, sectionTitle }) => {
      const titleIsRedundant = sectionTitle && sectionRef.includes(sectionTitle);
      return [documentTitle, sectionRef, titleIsRedundant ? "" : sectionTitle]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

const inputClass =
  "w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#1A1A2E] outline-none transition focus:ring-2 focus:border-[#2E3192] focus:ring-[#2E3192]/10";

const cardClass = "rounded-xl bg-gray-200 p-4 sm:p-5";
const labelClass = "mb-1.5 block text-sm font-semibold text-[#1A1A2E]";
const smallButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#1A1A2E] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";

export default function AdminTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { errors, clearError, clearErrors, setFieldErrors, handleError } = useFormErrors(FIELDS);

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  // Editable fields
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [remarks, setRemarks] = useState("");
  const [proofFiles, setProofFiles] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [resolved, setResolved] = useState(false);
  const fileInputRef = useRef(null);

  const proofUrls = useMemo(() => proofFiles.map((file) => URL.createObjectURL(file)), [proofFiles]);
  useEffect(() => () => proofUrls.forEach((url) => URL.revokeObjectURL(url)), [proofUrls]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // reset any previous success screen before loading another ticket
      setResolved(false);
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const data = await getTicket(id);
        if (cancelled) return;
        applyTicket(data);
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

  function applyTicket(data) {
    const aiResult = data.aiSuggestion?.result;
    setTicket(data);
    setStatus(data.status || "new");
    // Staff's own choice wins; if none was made yet, preselect what the AI suggested.
    setPriority(data.priority || aiResult?.priority || "");
    setCategory(data.category || aiResult?.category || "");
  }

  const clearProof = () => {
    setProofFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleProofChange = (event) => {
    const incoming = Array.from(event.target.files ?? []);
    event.target.value = ""; // allow re-selecting the same file
    if (incoming.length === 0) return;

    const valid = [];
    for (const file of incoming) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`"${file.name}" isn't a JPG or PNG.`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        toast.error(`"${file.name}" is over 5 MB.`);
        continue;
      }
      valid.push(file);
    }

    setProofFiles((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > MAX_ATTACHMENTS) {
        toast.error(`You can attach up to ${MAX_ATTACHMENTS} images.`);
        return combined.slice(0, MAX_ATTACHMENTS);
      }
      return combined;
    });
  };

  const removeProof = (index) => setProofFiles((prev) => prev.filter((_, i) => i !== index));

  const goBack = () => navigate(CONCERNS_BASE);

  // ---- Save Updates: only the fields that changed ----
  const handleSaveUpdates = async () => {
    if (!ticket || submitting) return;

    if (status === "resolved" && ticket.status !== "resolved") {
      return handleMarkResolved();
    }

    clearErrors();

    const changes = {};
    const remarksTrimmed = remarks.trim();
    if (remarksTrimmed) changes.remarks = remarksTrimmed;
    if (status !== ticket.status && status !== "new") changes.status = status;
    if (category !== ticket.category && category !== "") changes.category = category;
    if (priority !== ticket.priority && priority !== "") changes.priority = priority;
    if (proofFiles.length > 0) changes.attachments = proofFiles;

    if (Object.keys(changes).length === 0) {
      toast.info("No changes to save");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateTicket(ticket.id, changes);
      applyTicket(updated);
      setRemarks("");
      clearProof();
      clearErrors();
      toast.success("Ticket updated.");
    } catch (err) {
      handleError(err, { fallback: "Couldn't save updates. Try again." });
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Mark As Resolved ----
  const handleMarkResolved = async () => {
    if (!ticket || submitting) return;
    clearErrors();

    if (remarks.trim() === "") {
      setFieldErrors({ remarks: [RESOLUTION_REMARKS_MSG] });
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateTicket(ticket.id, {
        status: "resolved",
        remarks: remarks.trim(),
        category,
        priority,
        attachments: proofFiles,
      });
      applyTicket(updated);
      setRemarks("");
      clearProof();
      clearErrors();
      setResolved(true);
    } catch (err) {
      handleError(err, { fallback: "Couldn't mark as resolved. Try again." });
    } finally {
      setSubmitting(false);
    }
  };

  const canResolve = !!ticket && ticket.status !== "resolved" && ticket.status !== "closed";

  // AI suggestion (null/empty when the AI hasn't produced a result)
  const aiResult = ticket?.aiSuggestion?.result ?? null;
  // The ticket's own summary column; fall back to the latest AI run's summary.
  const aiSummary = ticket?.aiAnalysisSummary || aiResult?.summary || "";
  const aiCategory = aiResult?.category || "";
  const aiPriority = aiResult?.priority || "";
  // Categories are staff-managed on the server, so the AI may suggest one the built-in list lacks.
  const categoryOptions =
    aiCategory && !CATEGORY_OPTIONS.some((option) => option.value === aiCategory)
      ? [...CATEGORY_OPTIONS, { value: aiCategory, label: aiResult.categoryLabel || aiCategory }]
      : CATEGORY_OPTIONS;
  const bylawText = formatBylaws(aiResult);
  const bylawPlaceholder =
    BYLAW_PLACEHOLDERS[ticket?.aiSuggestion?.status] ?? DEFAULT_BYLAW_PLACEHOLDER;

  // Delete modal state - COMMENTED OUT
  // const [deletingTicket, setDeletingTicket] = useState(null);
  // const [isDeleting, setIsDeleting] = useState(false);

  // const handleDeleteTicket = async () => {
  //   if (!deletingTicket || isDeleting) return;
  //
  //   setIsDeleting(true);
  //   try {
  //     await deleteTicket(deletingTicket.id);
  //     toast.success("Concern ticket deleted.");
  //     setDeletingTicket(null);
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
          <AlertCircle size={24} className="mx-auto mb-2 text-red-600" />
          <p className="text-[#1A1A2E]">This concern ticket couldn't be found.</p>
          <button type="button" onClick={goBack} className={`${smallButtonClass} mt-3`}>
            Back to concerns
          </button>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-gray-200 p-6 text-center text-red-600">
          <AlertCircle size={24} className="mx-auto mb-2" />
          <p>{error}</p>
          <button type="button" onClick={() => setReloadToken((t) => t + 1)} className={`${smallButtonClass} mt-3`}>
            Try again
          </button>
        </div>
      ) : ticket && resolved ? (
        <ResolutionSuccess ticket={ticket} />
      ) : ticket ? (
        <>
          {/* CARD A */}
          <section className={cardClass} aria-label="Ticket">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {ticket.priority === "high" && <HighPriorityMarker />}
                <div>
                  {/* TODO: the API has no student/user number; resident.id is a temporary stand-in. */}
                  <p className="text-sm text-[#1A1A2E]">
                    Report ID: {ticket.ticketCode} | User ID: {ticket.resident?.id ?? "—"}
                  </p>
                  {ticket.resident && (
                    <p className="mt-0.5 text-xs text-gray-500">
                      Reported by {ticket.resident.name} ({ticket.resident.email})
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-gray-500">{formatDate(ticket.createdAt)}</span>

                <div className="min-w-[7rem]">
                  <label htmlFor="current-status" className="mb-1 block text-xs font-semibold text-gray-600">Current Status</label>
                  <select
                    id="current-status"
                    value={status}
                    onChange={(e) => { setStatus(e.target.value); clearError("status"); }}
                    aria-label="Current Status"
                    className={`${inputClass} py-1.5`}
                  >
                    {status === "new" && (
                      <option value="new" disabled>{STATUS_LABELS.new}</option>
                    )}
                    {STAFF_STATUS_OPTIONS.map((value) => (
                      <option key={value} value={value}>{STATUS_LABELS[value]}</option>
                    ))}
                  </select>
                  <FieldError id="current-status-error" errors={errors.status} />
                </div>

                <div className="min-w-[8rem]">
                  <label htmlFor="priority-level" className="mb-1 block text-xs font-semibold text-gray-600">Priority Level</label>
                  <select
                    id="priority-level"
                    value={priority}
                    onChange={(e) => { setPriority(e.target.value); clearError("priority"); }}
                    aria-label="Priority Level"
                    className={`${inputClass} py-1.5`}
                  >
                    <option value="">Priority Level</option>
                    {PRIORITY_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {PRIORITY_LABELS[value]}{value === aiPriority ? AI_TAG : ""}
                      </option>
                    ))}
                  </select>
                  <FieldError id="priority-level-error" errors={errors.priority} />
                </div>
              </div>
            </div>

            <h2 className="mt-3 text-base font-bold text-[#1A1A2E]">
              {ticket.categoryLabel || "Awaiting review"}
            </h2>

            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{ticket.description}</p>

            <div className="mt-4">
              <AttachmentCarousel attachments={ticket.attachments ?? []} />
            </div>
          </section>

          {/* CARD B: Concerns Analysis */}
          <section className={cardClass} aria-label="Concerns Analysis">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#1A1A2E]">
              <Sparkles size={18} className="text-[#2E3192]" />
              Concerns Analysis
            </h3>

            <div className="mb-4">
              <label htmlFor="category" className={labelClass}>Category:</label>
              <select
                id="category"
                value={category}
                onChange={(e) => { setCategory(e.target.value); clearError("category"); }}
                className={inputClass}
              >
                <option value=""></option>
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}{option.value === aiCategory ? AI_TAG : ""}
                  </option>
                ))}
              </select>
              <FieldError id="category-error" errors={errors.category} />
            </div>

            <div className="mb-4">
              <label htmlFor="associated-bylaw" className={labelClass}>Associated HOA Bylaw:</label>
              <textarea
                id="associated-bylaw"
                rows={Math.max(4, bylawText.split("\n").length)}
                value={bylawText}
                readOnly
                placeholder={bylawPlaceholder}
                className={`${inputClass} resize-none border-gray-300`}
              />
            </div>

            <div>
              <label htmlFor="ai-summary" className={labelClass}>AI Analysis Summary:</label>
              <textarea
                id="ai-summary"
                rows={Math.max(4, aiSummary.split("\n").length)}
                value={aiSummary}
                readOnly
                placeholder={"AI analysis summary is not yet available."}
                className={`${inputClass} resize-none border-gray-300`}
              />
            </div>
          </section>

          {/* Case History (between Concerns Analysis + Case Resolution); only when there are updates */}
          {(ticket.updates ?? []).length > 0 && (
            <section className={cardClass} aria-label="Case History">
              <h3 className="mb-3 text-base font-bold text-[#1A1A2E]">Case History</h3>
              <TicketTimeline updates={ticket.updates} />
            </section>
          )}

          {/* CARD C: Case Resolution */}
          <section className={cardClass} aria-label="Case Resolution">
            <h3 className="mb-3 text-base font-bold text-[#1A1A2E]">Case Resolution</h3>

            <div className="mb-4">
              <label htmlFor="remarks" className={labelClass}>Remarks:</label>
              <textarea
                id="remarks"
                rows={8}
                maxLength={MAX_REMARKS}
                value={remarks}
                onChange={(e) => { setRemarks(e.target.value); clearError("remarks"); }}
                {...fieldErrorProps("remarks-error", errors.remarks)}
                className={`${inputClass} resize-y ${hasErrors(errors.remarks) ? FIELD_ERROR_INPUT_CLASS : "border-gray-300"}`}
              />
              <FieldError id="remarks-error" errors={errors.remarks} />
              <p className="mt-1 text-right text-xs text-gray-400">{remarks.length} / {MAX_REMARKS}</p>
            </div>

            <div>
              <label className={labelClass}>Resolution Proof:</label>
              <button type="button" onClick={() => fileInputRef.current?.click()} className={smallButtonClass}>
                <Upload size={15} />
                Upload Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png"
                onChange={handleProofChange}
                className="hidden"
              />

              {proofFiles.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {proofFiles.map((file, index) => (
                    <div key={`${file.name}-${index}`} className="relative">
                      <img
                        src={proofUrls[index]}
                        alt={file.name}
                        className="h-20 w-20 rounded-lg border border-gray-300 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeProof(index)}
                        aria-label={`Remove ${file.name}`}
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-gray-600 shadow transition hover:text-red-500"
                      >
                        <X size={12} strokeWidth={2.5} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* <button
              type="button"
              onClick={() => setDeletingTicket(ticket)}
              disabled={submitting || isDeleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 size={15} strokeWidth={1.75} />
              Delete Ticket
            </button> */}

            <button type="button" onClick={handleSaveUpdates} disabled={submitting} className={smallButtonClass}>
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save Updates
            </button>

            {canResolve && (
              <button type="button" onClick={handleMarkResolved} disabled={submitting} className={smallButtonClass}>
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                Mark As Resolved
              </button>
            )}
          </div>
        </>
      ) : null}

      {/* Delete confirmation modal */}
      {/* <ConfirmDeleteTicketModal
        ticket={deletingTicket}
        title="Delete Concern Ticket"
        description="This action cannot be undone and will permanently remove the ticket and all its history."
        isSubmitting={isDeleting}
        onClose={() => setDeletingTicket(null)}
        onConfirm={handleDeleteTicket}
      /> */}
    </div>
  );
}

function ResolutionSuccess({ ticket }) {
  return (
    <section className="flex min-h-[24rem] items-center justify-center rounded-xl bg-gray-200 p-8">
      <div className="text-center">
        <CheckCircle2 size={64} className="mx-auto text-[#1A1A2E]" />
        <p className="mt-4 text-lg font-bold text-[#1A1A2E]">Success !</p>
        <p className="mt-1 text-xs text-[#1A1A2E] underline">
          Report ID: {ticket.ticketCode} | User ID: {ticket.resident?.id ?? "—"}
        </p>
        <p className="mt-1 text-xs text-gray-600">Successfully marked as resolved !</p>
      </div>
    </section>
  );
}
