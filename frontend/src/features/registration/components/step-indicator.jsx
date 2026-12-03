const STEPS = ["Basic Info", "Set Password", "ID Validation", "Verification"];

export default function StepIndicator({ current }) {
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-3 px-2 sm:gap-x-3">
      {STEPS.map((label, i) => (
        <div
          key={label}
          className="flex shrink-0 items-center gap-1.5 sm:gap-3"
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-all duration-300 sm:h-8 sm:w-8 sm:text-xs ${
                i < current
                  ? "bg-[#F5D000] text-[#1A1A2E]"
                  : i === current
                  ? "bg-[#2E3192] text-white shadow-md"
                  : "bg-gray-100 text-gray-400"
              }`}
            >
              {i + 1}
            </div>

            <span
              className={`text-[10px] font-medium whitespace-nowrap transition-colors duration-300 sm:text-sm ${
                i <= current ? "text-[#1A1A2E]" : "text-gray-400"
              }`}
            >
              {label}
            </span>
          </div>

          {i < STEPS.length - 1 && (
            <div
              className={`h-px w-3 shrink-0 transition-colors duration-300 sm:w-10 ${
                i < current ? "bg-[#F5D000]" : "bg-gray-200"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
