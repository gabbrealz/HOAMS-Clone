import { useNavigate } from "react-router-dom";
import { usePageTitle } from "#hooks/use-page-title";
import AuthShell from "#layouts/auth-shell";

export default function NotFoundPage() {
  usePageTitle("Page Not Found");
  const navigate = useNavigate();

  return (
    <AuthShell>
      <div className="rounded-[2.5rem] border border-white/20 bg-white p-8 text-center shadow-2xl shadow-black/20 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-wider text-[#2E3192]">404</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-[#1A1A2E]">Page not found</h1>
        <p className="mt-2 text-sm text-[#1A1A2E]/60">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-8 w-full rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95"
        >
          Back to Home
        </button>
      </div>
    </AuthShell>
  );
}
