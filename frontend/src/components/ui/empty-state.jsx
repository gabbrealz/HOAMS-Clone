import { Inbox } from "lucide-react";

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 px-6 py-12 text-center ${className}`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF0F7] text-[#2E3192]">
        <Icon size={20} strokeWidth={1.75} />
      </div>

      <p className="text-sm font-semibold text-[#1A1A2E]">{title}</p>

      {description && (
        <p className="max-w-xs text-xs text-gray-500">{description}</p>
      )}
    </div>
  );
}
