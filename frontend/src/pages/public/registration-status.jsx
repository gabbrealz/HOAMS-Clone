import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { usePageTitle } from "#hooks/use-page-title";
import { ApiError, ERROR_CODES } from "#services/errors";
import { useToast } from "#contexts/ToastContext";
import AuthShell from "#layouts/auth-shell";
import Field from "#components/ui/field";
import {
  checkApplicationStatus,
  ApplicationStatus,
  isKnownStatus
} from "#features/registration";

export default function RegistrationStatus() {
  usePageTitle("Check Status");
  const navigate = useNavigate();
  const toast = useToast();

  const [referenceNo, setReferenceNo] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [statusResult, setStatusResult] = useState(null); // the application receipt
  const [referenceError, setReferenceError] = useState("");

  const handleCheckStatus = async (e) => {
    e.preventDefault();
    const trimmedRef = referenceNo.trim();
    if (!trimmedRef) return;

    setIsChecking(true);
    setReferenceError("");
    setStatusResult(null);

    try {
      const response = await checkApplicationStatus(trimmedRef);
      setStatusResult(response);
    } catch (err) {
      if (err instanceof ApiError && err.code === ERROR_CODES.NOT_FOUND) {
        // About the value just typed, so it goes under the input.
        setReferenceError("No application matches this reference number. Check it and try again.");
      } else {
        toast.error(err, { fallback: "Couldn't check the status. Try again." });
      }
    } finally {
      setIsChecking(false);
    }
  };

  const resetSearch = () => {
    setStatusResult(null);
    setReferenceError("");
    setReferenceNo("");
  };

  // Determine normalized status key from backend response
  const currentStatus = (statusResult?.status || "").toLowerCase();

  return (
    <AuthShell onBack={() => navigate("/")}>
      <div className="rounded-[2.5rem] border border-white/20 bg-white p-8 shadow-2xl shadow-black/20 sm:p-10">
        
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 h-12 w-auto">
            <img
              src="/assets/logo_1.png"
              alt="HOAMS Logo"
              className="h-full w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#1A1A2E]">
            Application Status
          </h1>
          {!statusResult && (
            <p className="mt-2 text-sm text-[#1A1A2E]/60">
              Enter your reference number below to check the current status of your registration.
            </p>
          )}
        </div>

        <main>
          {!statusResult && (
            <form onSubmit={handleCheckStatus} className="flex flex-col gap-5">
              <Field
                className="w-full"
                label="Reference Number"
                placeholder="e.g. MVA-2026-A1B2C3D4"
                value={referenceNo}
                error={referenceError}
                onChange={(value) => {
                  setReferenceNo(value);
                  if (referenceError) setReferenceError("");
                }}
              />

              <button
                type="submit"
                disabled={!referenceNo.trim() || isChecking}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
              >
                {isChecking ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    Checking records...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Check Status
                  </>
                )}
              </button>
            </form>
          )}
          {statusResult &&
            (isKnownStatus(currentStatus) ? (
              <ApplicationStatus
                variant="lookup"
                status={currentStatus}
                errorMessage={statusResult.rejectionReason}
                onProceed={() => navigate("/login")}
                onRetry={() => navigate("/register")}
                onCheckAnother={resetSearch}
              />
            ) : (
              <div className="flex flex-col items-center gap-3">
                <p className="text-center text-sm text-[#1A1A2E]/70">
                  We couldn't determine the status of this application. Please try again later or contact the HOA office.
                </p>
                <button
                  type="button"
                  onClick={resetSearch}
                  className="text-sm font-bold text-gray-500 hover:text-gray-700"
                >
                  Check another application
                </button>
              </div>
            ))}
        </main>
      </div>
    </AuthShell>
  );
}
