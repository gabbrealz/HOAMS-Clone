import { TriangleLeftIcon } from "./icons";

// The round "back" button at the top of the reading view and of the editor page.
export default function BackButton({ onClick, ref, label = "Back to announcements", disabled = false }) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-800 transition-colors hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
    >
      <TriangleLeftIcon />
    </button>
  );
}
