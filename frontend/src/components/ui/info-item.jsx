export default function InfoItem({ label, className = "", children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-medium text-[#1A1A2E]">
        {children}
      </p>
    </div>
  );
}
