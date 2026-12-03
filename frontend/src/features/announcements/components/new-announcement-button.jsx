import { PlusIcon } from "./icons";

export default function NewAnnouncementButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
    >
      <PlusIcon />
      <span className="hidden sm:inline">Create announcement</span>
      <span className="sm:hidden">New</span>
    </button>
  );
}
