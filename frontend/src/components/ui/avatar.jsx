import { initials, getFullName } from "../../utils/person.js";

export const AVATAR_COLORS = ["#2E3192", "#B69A00", "#4B4FC4"];

// sm = table rows (h-8), lg = modal summary cards (h-11, no shrink-0 in the original)
const SIZE_CLASSES = {
  sm: "h-8 w-8 shrink-0 text-[11px]",
  lg: "h-11 w-11 text-sm",
};

// Stable color per person: hash of id (name when there is no id), so table and modal agree.
const hash = (value) => {
  let h = 0;
  for (const ch of String(value)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
};

export default function Avatar({ person, size = "sm" }) {
  const seed = person?.id ?? getFullName(person) ?? "";

  return (
    <div
      className={`flex ${SIZE_CLASSES[size]} items-center justify-center rounded-full font-semibold text-white`}
      style={{
        backgroundColor: AVATAR_COLORS[hash(seed) % AVATAR_COLORS.length],
      }}
    >
      {initials(person)}
    </div>
  );
}
