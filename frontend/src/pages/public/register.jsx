import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePageTitle } from "#hooks/use-page-title";
import { useFormErrors } from "#hooks/use-form-errors";
import { useToast } from "#contexts/ToastContext";
import AuthShell from "#layouts/auth-shell";
import {
  RegisterHeader,
  BasicInfoStep,
  PasswordStep,
  IDValidationStep,
  VerificationStep
} from "#features/registration";

/* ---------------- Flow controller ---------------- */

// The step that shows each field. The server validates everything at once on
// submit, so this is how an error is sent back to the step that can fix it.
const FIELD_STEPS = {
  firstName: 0,
  lastName: 0,
  middleInitial: 0,
  unitId: 0,
  email: 0,
  phone: 0,
  password: 1,
  idFile: 2,
};
const REGISTER_FIELDS = Object.keys(FIELD_STEPS);

export default function RegisterFlow() {
  usePageTitle("Register");
  const navigate = useNavigate();
  const toast = useToast();
  const { errors, clearError, handleError } = useFormErrors(REGISTER_FIELDS);

  const [step, setStep] = useState(0);
  const [isPasswordLocked, setIsPasswordLocked] = useState(false);
  const [data, setData] = useState({
    firstName: "",
    lastName: "",
    middleInitial: "",
    unitId: null, // Stores Property PK
    blockLot: "", // Displays human-readable Block and Lot
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    idFile: null,
  });

  // Steps call setData({ ...data, field: value }). Editing a field clears the
  // server error shown on it.
  const handleDataChange = (next) => {
    Object.keys(next).forEach((key) => {
      if (next[key] !== data[key]) clearError(key);
    });
    setData(next);
  };

  // The submit (final step) was rejected for specific fields: show them and
  // go back to the earliest step that has one.
  const handleValidationError = (error) => {
    handleError(error);
    setIsPasswordLocked(false); // a rejected password has to be editable
    const steps = Object.keys(error.fields)
      .filter((name) => name in FIELD_STEPS)
      .map((name) => FIELD_STEPS[name]);
    setStep(steps.length ? Math.min(...steps) : 0);
    toast.error("Some details need fixing. Check the highlighted fields.");
  };

  return (
    <AuthShell
      onBack={() => navigate("/")}
      maxWidthClassName="max-w-4xl"
    >
      <div className="rounded-[2.5rem] border border-white/20 bg-white p-8 shadow-2xl shadow-black/20 sm:p-12">
        <RegisterHeader current={step} />

        <main>
          {step === 0 && (
            <BasicInfoStep
              data={data}
              setData={handleDataChange}
              errors={errors}
              onNext={() => setStep(1)}
              onGoToLogin={() => navigate("/login")}
              onGoToCheckStatus={() => navigate("/registration-status")}
            />
          )}

          {step === 1 && (
            <PasswordStep
              data={data}
              setData={handleDataChange}
              errors={errors}
              onNext={() => setStep(2)}
              onBack={() => setStep(0)}
              isPasswordLocked={isPasswordLocked}
            />
          )}

          {step === 2 && (
            <IDValidationStep
              data={data}
              setData={handleDataChange}
              errors={errors}
              onNext={() => setStep(3)}
              onBack={() => setStep(1)}
            />
          )}

          {step === 3 && (
            <VerificationStep
              data={data}
              onValidationError={handleValidationError}
              onProceedToDashboard={() => navigate("/login")}
              onRetryRegistration={() => {
                setIsPasswordLocked(true);
                setStep(0);
              }}
            />
          )}
        </main>
      </div>
    </AuthShell>
  );
}
