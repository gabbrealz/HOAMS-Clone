import { motion } from "framer-motion";
import { Clock, CheckCircle2, XCircle } from "lucide-react";

const BUTTON_CLASS =
  "rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95";
const REJECTION_BOX_CLASS = "w-full rounded-2xl border border-rose-200 bg-rose-50 p-5";
const DEFAULT_REJECTION_MESSAGE =
  "Your application could not be verified. Please review your submitted details and ensure your uploaded ID photo is clear and valid.";

const REGISTER_CONTAINER_CLASS =
  "mx-auto flex max-w-lg flex-col items-center px-6 py-10 text-center sm:py-20";
const LOOKUP_CONTAINER_CLASS = "flex flex-col items-center text-center";

const HEADINGS = {
  register: {
    pending: "Under Review",
    approved: "Registration Confirmed!",
    rejected: "Registration Denied",
  },
  lookup: {
    pending: "Under Review",
    approved: "Approved!",
    rejected: "Application Denied",
  },
};

const BODY_TEXT = {
  register: {
    pending:
      "Your application is being reviewed by the HOA administration. This typically takes 1-2 business days.",
    approved: "Your account has been successfully verified. Welcome to the community!",
  },
  lookup: {
    pending:
      "Your application is currently being reviewed by the HOA administration. This process typically takes 1-2 business days.",
    approved:
      "Your residency application has been approved. You can now log in to access the resident dashboard.",
  },
};

const LOOKUP_ICONS = {
  pending: { Icon: Clock, className: "bg-amber-100 text-amber-600" },
  approved: { Icon: CheckCircle2, className: "bg-emerald-100 text-emerald-600" },
  rejected: { Icon: XCircle, className: "bg-rose-100 text-rose-600" },
};

export default function ApplicationStatus({
  status = "pending",
  variant = "register", // "register" | "lookup"
  errorMessage = "", //ADMIN REJECTION MESSAGE
  onProceed,
  onRetry,
  onCheckAnother,
}) {
  const isLookup = variant === "lookup";
  const copyKey = isLookup ? "lookup" : "register";
  const bodyClass = isLookup
    ? "mt-2 text-sm text-[#1A1A2E]/70"
    : "mt-4 text-sm text-[#1A1A2E]/60";
  const buttonWidth = isLookup ? "w-full" : "w-full sm:w-auto";
  const showCheckAnother = isLookup && Boolean(onCheckAnother);
  const lookupIcon = isLookup ? LOOKUP_ICONS[status] : null;
  const LookupIcon = lookupIcon?.Icon;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={isLookup ? LOOKUP_CONTAINER_CLASS : REGISTER_CONTAINER_CLASS}
    >
      {lookupIcon && (
        <div
          className={`mb-4 flex h-16 w-16 items-center justify-center rounded-full ${lookupIcon.className}`}
        >
          <LookupIcon className="h-8 w-8" />
        </div>
      )}

      {isLookup ? (
        <h3 className="text-xl font-bold text-[#1A1A2E]">{HEADINGS[copyKey][status]}</h3>
      ) : (
        <h2 className="mt-5 text-2xl font-black tracking-tight text-[#1A1A2E] sm:text-3xl">
          {HEADINGS[copyKey][status]}
        </h2>
      )}

      {status === "pending" && (
        <>
          <p className={bodyClass}>{BODY_TEXT[copyKey].pending}</p>
          {showCheckAnother && (
            <button
              type="button"
              onClick={onCheckAnother}
              className="mt-8 text-sm font-bold text-[#2E3192] hover:underline"
            >
              Check another application
            </button>
          )}
        </>
      )}

      {status === "approved" && (
        <>
          <p className={bodyClass}>{BODY_TEXT[copyKey].approved}</p>
          {!isLookup && (
            <div className="mt-8 flex items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2E3192]/20 border-t-[#2E3192]" />
              <span className="ml-3 text-sm font-semibold text-[#2E3192]">Redirecting to dashboard...</span>
            </div>
          )}
          <button
            type="button"
            onClick={onProceed}
            className={`mt-8 ${buttonWidth} ${BUTTON_CLASS}`}
          >
            {isLookup ? "Proceed to Login" : "Go to Dashboard Now"}
          </button>
        </>
      )}

      {status === "rejected" && (
        <div className="mt-6 flex w-full flex-col items-center text-left">
          <div className={REJECTION_BOX_CLASS}>
            <p className="mt-1 text-sm text-rose-600">
              {errorMessage || DEFAULT_REJECTION_MESSAGE}
            </p>
          </div>

          {isLookup ? (
            <div className="mt-6 flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={onRetry}
                className={`${buttonWidth} ${BUTTON_CLASS}`}
              >
                Submit New Application
              </button>
              {showCheckAnother && (
                <button
                  type="button"
                  onClick={onCheckAnother}
                  className="text-sm font-bold text-gray-500 hover:text-gray-700"
                >
                  Check another application
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-6 w-full px-2">
                <h3 className="text-sm font-bold text-[#1A1A2E]">Steps to Re-register:</h3>
                <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-[#1A1A2E]/70">
                  <li>Prepare a clear, unblurred photo of a valid government ID.</li>
                  <li>Double-check that your inputted Block & Lot number matches your documents exactly.</li>
                  <li>Submit a new application for administrative review.</li>
                </ol>
              </div>

              <button
                type="button"
                onClick={onRetry}
                className={`mt-10 ${buttonWidth} ${BUTTON_CLASS}`}
              >
                Start Re-registration
              </button>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}