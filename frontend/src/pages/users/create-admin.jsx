import { useState } from "react";
import { motion } from "framer-motion";
import {
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  Loader2,
} from "lucide-react";

import Sidebar from "#layouts/sidebar";
import Card from "#components/ui/card";
import { NameFields } from "#features/users";
import DashboardHeader from "#layouts/dashboard-header"
import DashboardShell from "#layouts/dashboard-shell"
import { USER_ADMIN_NAV } from "#features/dashboard";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";
import { usePageTitle } from "#hooks/use-page-title";
import { useFormErrors } from "#hooks/use-form-errors";
import { useToast } from "#contexts/ToastContext";
import { createStaffAccount } from "#features/users";
import { generatePassword } from "#utils/password";
import { formatPhoneInput } from "#utils/phone";

function InputField({
  label,
  name,
  value,
  onChange,
  placeholder,
  icon: Icon,
  type = "text",
  maxLength,
  error,
}) {
  const errorId = `${name}-error`;

  return (
    <div className="w-full">
      <label
        htmlFor={name}
        className="mb-2 block text-xs font-semibold text-[#1A1A2E]"
      >
        {label}
      </label>

      <div className="relative">
        <Icon
          size={16}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
        />

        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
          required
          {...fieldErrorProps(errorId, error)}
          className={`w-full rounded-xl border bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-[#1A1A2E] outline-none transition focus:bg-white focus:ring-2 ${
            hasErrors(error)
              ? FIELD_ERROR_INPUT_CLASS
              : "border-gray-200 focus:border-[#2E3192] focus:ring-[#2E3192]/10"
          }`}
        />
      </div>

      <FieldError id={errorId} errors={error} />
    </div>
  );
}

const CREATE_ADMIN_FIELDS = ["email", "firstName", "middleInitial", "lastName", "phone", "password"];

const EMPTY_FORM = {
  email: "",
  firstName: "",
  middleInitial: "",
  lastName: "",
  phone: "",
};

export default function CreateAdminPage() {
  usePageTitle("Admin");
  const toast = useToast();
  const { errors, clearError, clearErrors, handleError } = useFormErrors(CREATE_ADMIN_FIELDS);

  const [form, setForm] = useState(EMPTY_FORM);

  const [password, setPassword] = useState(() => generatePassword());
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
 
  const setField = (name, value) => {
    clearError(name);
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleChange = (event) => setField(event.target.name, event.target.value);

  const regeneratePassword = () => {
    setPassword(generatePassword());
    setCopied(false);
    clearError("password");
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(password);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Unable to copy password:", error);
    }
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);

    setPassword(generatePassword());
    setShowPassword(false);
    setCopied(false);
  };

  const handleCreateAdmin = async (event) => {
    event.preventDefault();

    if (isCreating) return;

    clearErrors();
    setIsCreating(true);

    try {
      await createStaffAccount({ ...form, password });

      resetForm();
      toast.success("Admin account created successfully.");
    } catch (error) {
      handleError(error, { fallback: "Couldn't create the account. Try again." });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <DashboardShell sidebar={<Sidebar items={USER_ADMIN_NAV} />}>
      <DashboardHeader
        title="Create Admin Account"
        subtitle="Creation of admin and board member accounts"
      />

      <Card
        as={motion.div}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.25,
          ease: "easeOut",
        }}
      >
        <form onSubmit={handleCreateAdmin}>
          <div className="grid gap-4 lg:grid-cols-2">
            {/* ACCOUNT INFORMATION */}
            <motion.section
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: 0.25,
                delay: 0.05,
              }}
              className="rounded-2xl bg-white p-5"
            >
              <div className="mb-5">
                <h3 className="text-base font-bold text-[#1A1A2E]">
                  Account Information
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Enter the details of the new administrator.
                </p>
              </div>

              <div className="space-y-4">
                <InputField
                  label="Email Address"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="admin@example.com"
                  icon={Mail}
                  type="email"
                  error={errors.email}
                />

                <NameFields
                  label="Administrator Name"
                  value={form}
                  onChange={setField}
                  errors={errors}
                />

                <InputField
                  label="Phone Number"
                  name="phone"
                  value={form.phone}
                  onChange={(event) => setField("phone", formatPhoneInput(event.target.value))}
                  placeholder="0917 123 4567"
                  icon={Phone}
                  type="tel"
                  error={errors.phone}
                />
              </div>
            </motion.section>

            {/* PASSWORD */}
            <motion.section
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: 0.25,
                delay: 0.1,
              }}
              className="rounded-2xl bg-white p-5"
            >
              <div className="mb-5">
                <h3 className="text-base font-bold text-[#1A1A2E]">
                  Initial Password
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  A secure password is automatically generated for the new
                  administrator.
                </p>
              </div>

              <div className="rounded-2xl border border-[#D9DBE5] bg-[#F8F9FC] p-4">
                <label
                  htmlFor="generated-password"
                  className="mb-2 block text-xs font-semibold text-[#1A1A2E]"
                >
                  Generated Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={16}
                    strokeWidth={1.8}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="generated-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    readOnly
                    {...fieldErrorProps("generated-password-error", errors.password)}
                    className={`w-full rounded-xl border bg-white py-2.5 pl-10 pr-24 font-mono text-sm text-[#1A1A2E] outline-none ${
                      hasErrors(errors.password) ? "border-rose-400" : "border-gray-200"
                    }`}
                  />

                  <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((previous) => !previous)
                      }
                      className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#2E3192]"
                      title={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={copyPassword}
                      className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#2E3192]"
                      title="Copy password"
                    >
                      {copied ? (
                        <Check size={16} />
                      ) : (
                        <Copy size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <FieldError id="generated-password-error" errors={errors.password} />

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] leading-5 text-gray-500">
                    Make sure to securely provide this password to the new
                    administrator.
                  </p>

                  <button
                    type="button"
                    onClick={regeneratePassword}
                    className="flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#2E3192] px-3.5 py-2 text-xs font-medium text-[#2E3192] transition-colors hover:bg-[#2E3192] hover:text-white"
                  >
                    <RefreshCw size={14} />
                    Regenerate
                  </button>
                </div>
              </div>
            </motion.section>
          </div>

          {/* ACTIONS */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.25,
              delay: 0.15,
            }}
            className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
          >
            <button
              type="submit"
              disabled={isCreating}
              className="flex items-center justify-center gap-1.5 rounded-full bg-[#2E3192] px-5 py-2.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#252879] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreating ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  <ShieldCheck size={14} />
                  Create Admin Account
                </>
              )}
            </button>
          </motion.div>
        </form>
      </Card>
    </DashboardShell>
  );
}
