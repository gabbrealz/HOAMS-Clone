import { motion } from "framer-motion";

export default function ResidentsTabs({
  activeTab,
  pendingCount,
  onTabChange,
}) {
  return (
    <div className="mb-5 flex w-full overflow-x-auto border-b border-[#D6D8E5]">
      <button
        type="button"
        onClick={() => onTabChange("residents")}
        className={`relative shrink-0 px-4 pb-3 text-sm font-medium transition-colors ${
          activeTab === "residents"
            ? "text-[#2E3192]"
            : "text-gray-500 hover:text-[#2E3192]"
        }`}
      >
        All Residents
        {activeTab === "residents" && (
          <motion.span
            layoutId="residentTabIndicator"
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 35,
            }}
            className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#2E3192]"
          />
        )}
      </button>

      <button
        type="button"
        onClick={() => onTabChange("pending")}
        className={`relative flex shrink-0 items-center gap-2 px-4 pb-3 text-sm font-medium transition-colors ${
          activeTab === "pending"
            ? "text-[#2E3192]"
            : "text-gray-500 hover:text-[#2E3192]"
        }`}
      >
        Pending Review
        <span
          className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold transition-colors ${
            activeTab === "pending"
              ? "bg-[#2E3192] text-white"
              : "bg-red-600 text-white"
          }`}
        >
          {pendingCount}
        </span>
        {activeTab === "pending" && (
          <motion.span
            layoutId="residentTabIndicator"
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 35,
            }}
            className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#2E3192]"
          />
        )}
      </button>
    </div>
  );
}
