import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "#contexts/AuthContext";
import { getDashboardPath } from "#utils/navigation";
import VillageBackdrop from "#layouts/village-backdrop";

export default function Hero() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <section className="relative flex min-h-[640px] items-center overflow-hidden border-b border-[#20215E] sm:min-h-[680px]">
      <VillageBackdrop variant="hero" />

      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-20 pt-32 text-center sm:px-6 sm:pb-24 sm:pt-40">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#F5D000] sm:text-sm sm:tracking-[0.25em]">
          Magallanes Village Association
        </p>

        <h1 className="mt-4 text-5xl font-black leading-none tracking-tight text-white sm:mt-5 sm:text-6xl md:text-7xl">
          HOAMS
        </h1>

        <p className="mt-3.5 text-xs font-medium uppercase tracking-[0.16em] text-white/70 sm:mt-4 sm:text-sm md:text-base">
          Homeowners Association Management System
        </p>

        <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-white/80 sm:mt-6 sm:text-base">
          Stay informed, manage community concerns, and access important
          information through one centralized system for Magallanes Village.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:mt-9 sm:flex-row">
          {user ? (
            <button
              type="button"
              onClick={() => navigate(getDashboardPath(user))}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#F5D000] px-7 py-3.5 text-sm font-bold text-[#1A1A2E] shadow-lg transition-all duration-150 hover:bg-[#FFD91A] sm:w-auto"
            >
              <span>Access Dashboard</span>
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="transition-transform duration-150 group-hover:translate-x-1"
              />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#F5D000] px-7 py-3.5 text-sm font-bold text-[#1A1A2E] shadow-lg transition-all duration-150 hover:bg-[#FFD91A] sm:w-auto"
              >
                <span>Register Account</span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/registration-status")}
                className="inline-flex w-full items-center justify-center rounded-md border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors duration-150 hover:bg-white/20 sm:w-auto"
              >
                Registration Status
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}