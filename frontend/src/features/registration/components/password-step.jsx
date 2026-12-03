import Field from "#components/ui/field";

export default function PasswordStep({ data, setData, errors = {}, onNext, onBack, isPasswordLocked }) {
  const isPasswordValid = data.password && data.password === data.confirmPassword;
  const mismatch = !isPasswordLocked && data.confirmPassword && data.password !== data.confirmPassword;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center text-center">
      <h2 className="text-xl font-bold text-[#1A1A2E]">Set Your Password</h2>
      <p className="mt-2 text-sm text-[#1A1A2E]/60">
        {isPasswordLocked 
          ? "Your password has already been set and is securely locked for your application review."
          : "Create a secure password to protect your account and sign in later. Use 8 to 64 characters with an uppercase letter, a lowercase letter, and a number."}
      </p>

      <div className="mt-8 flex w-full flex-col gap-4 text-left">
        <Field
          label="Password"
          type="password"
          value={data.password}
          placeholder="Enter a secure password"
          disabled={isPasswordLocked}
          error={errors.password}
          onChange={(v) => setData({ ...data, password: v })}
        />
        <Field
          label="Confirm Password"
          type="password"
          value={data.confirmPassword}
          placeholder="Re-enter your password"
          disabled={isPasswordLocked}
          error={mismatch ? "Passwords do not match." : undefined}
          onChange={(v) => setData({ ...data, confirmPassword: v })}
        />
      </div>

      <div className="mt-10 flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
        <button
          type="button"
          onClick={onBack}
          className="w-full rounded-2xl border border-gray-200 bg-white px-8 py-3.5 text-sm font-bold text-gray-500 transition-colors hover:bg-gray-50 sm:w-auto"
        >
          Back
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!isPasswordValid}
          className="w-full rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 sm:w-auto"
        >
          Next Step
        </button>
      </div>
    </div>
  );
}
