import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Loader2, Eye, EyeOff } from "lucide-react";
import { usePageTitle } from "#hooks/use-page-title";
import { useFormErrors } from "#hooks/use-form-errors";
import { useAuth } from "#contexts/AuthContext";
import { login } from "#features/users";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";
import { getPostLoginPath } from "#utils/navigation";
import AuthShell from "#layouts/auth-shell";

const LOGIN_FIELDS = ["email", "password"];

const INPUT_BASE_CLASS =
  "w-full rounded-2xl border bg-white py-3 pl-11 pr-4 text-sm text-[#1A1A2E] outline-none transition-all duration-200 placeholder:text-[#1A1A2E]/30 focus:ring-4 disabled:bg-gray-50 disabled:opacity-60";
const INPUT_OK_CLASS = "border-[#2E3192]/20 focus:border-[#2E3192] focus:ring-[#2E3192]/10";

export default function LoginPage() {
  usePageTitle("Login");
  const navigate = useNavigate();
  const location = useLocation();
  const { setUser } = useAuth();

  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { errors, clearError, clearErrors, handleError } = useFormErrors(LOGIN_FIELDS);
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearErrors();
    setLoading(true);

    try {
      const res = await login(form);
      setUser(res.user);
      // Their dashboard, or the shared page (an announcement link) that sent them here.
      navigate(getPostLoginPath(res.user, location.state?.from));
    } catch (err) {
      // "Invalid email or password." arrives as a toast; per-field problems
      // (e.g. a missing value) appear under the field.
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell onBack={() => navigate("/")}>
      {/* Main Card */}
      <div className="rounded-[2.5rem] border border-white/20 bg-white p-8 shadow-2xl shadow-black/20 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-12 w-auto">
            <img
              src="/assets/logo_1.png"
              alt="HOAMS Logo"
              className="h-full w-auto object-contain"
            />
          </div>

          <h1 className="text-3xl font-black tracking-tight text-[#1A1A2E]">
            Resident Login
          </h1>

          <p className="mt-1.5 text-xs text-[#1A1A2E]/60">
            Access your HOAMS dashboard
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
          {/* Email Field */}
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]"
            >
              Email Address
            </label>

            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-[#2E3192]/40">
                <Mail size={18} />
              </span>

              <input
                id="email"
                type="email"
                required
                disabled={loading}
                value={form.email}
                onChange={(e) => {
                  clearError("email");
                  setForm({ ...form, email: e.target.value });
                }}
                {...fieldErrorProps("email-error", errors.email)}
                className={`${INPUT_BASE_CLASS} ${hasErrors(errors.email) ? FIELD_ERROR_INPUT_CLASS : INPUT_OK_CLASS}`}
                placeholder="resident@example.com"
              />
            </div>

            <FieldError id="email-error" errors={errors.email} />
          </div>

          {/* Password Field */}
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]"
            >
              Password
            </label>

            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-[#2E3192]/40">
                <Lock size={18} />
              </span>

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                disabled={loading}
                value={form.password}
                onChange={(e) => {
                  clearError("password");
                  setForm({ ...form, password: e.target.value });
                }}
                {...fieldErrorProps("password-error", errors.password)}
                className={`${INPUT_BASE_CLASS} pr-11 ${hasErrors(errors.password) ? FIELD_ERROR_INPUT_CLASS : INPUT_OK_CLASS}`}
                placeholder="••••••••"
              />

              <button
                type="button"
                disabled={loading}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-[#2E3192]/40 transition-colors hover:text-[#2E3192] disabled:opacity-50"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <FieldError id="password-error" errors={errors.password} />
          </div>

          {/* Remember Me & Forgot Password */}
          <div className="flex items-center justify-between text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#1A1A2E]/80">
              <input
                type="checkbox"
                disabled={loading}
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-[#2E3192]/30 accent-[#2E3192] disabled:opacity-50"
              />
              Remember me
            </label>

            <a
              href="#forgot"
              className="font-semibold text-[#2E3192] hover:underline"
            >
              Forgot Password?
            </a>
          </div>

          {/* Submit Button with Spinner */}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2E3192] py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              "Sign In"
            )}
          </button>

          {/* Registration Redirect */}
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={loading}
              onClick={() => navigate("/register")}
              className="text-xs font-medium text-[#1A1A2E]/70 hover:text-[#1A1A2E] disabled:opacity-50"
            >
              Don't have an account yet?{" "}
              <span className="font-bold text-[#2E3192] underline underline-offset-2">
                Register here
              </span>
            </button>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}
