import { PRIORITIES } from "../constants.js";

// Shared by the desktop card and the small-screen dropdown.
export default function PriorityList({ selected, onToggle }) {
  return (
    <ul className="space-y-1">
      {PRIORITIES.map((p) => (
        <li key={p.value}>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium text-[#1A1A2E] hover:bg-gray-100">
            <input
              type="checkbox"
              checked={selected.includes(p.value)}
              onChange={() => onToggle(p.value)}
              className="h-4 w-4 cursor-pointer accent-indigo-600"
            />
            <span className={`h-2 w-2 rounded-full ${p.dot}`} aria-hidden="true" />
            {p.label}
          </label>
        </li>
      ))}
    </ul>
  );
}
