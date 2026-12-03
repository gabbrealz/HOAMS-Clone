import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2 } from "lucide-react";
import { ASSIGNABLE_ROLES, ROLES, normalizeRoles, toggleRole } from "#utils/roles";

const GAP = 8;
const HIDDEN = { top: 0, left: 0, visibility: "hidden" };

export default function MultiRoleDropdown({ anchorRef, currentRoles = [], onSave, onClose, isUpdating = false }) {
  const [selectedRoles, setSelectedRoles] = useState(() => normalizeRoles(currentRoles));
  const panelRef = useRef(null);
  const [pos, setPos] = useState(null);

  // Anchor to the badge; flip above only when it would leave the viewport
  useLayoutEffect(() => {
    const place = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!anchor || !panel) return;

      const below = anchor.bottom + GAP;
      const top =
        below + panel.height > window.innerHeight - GAP
          ? Math.max(GAP, anchor.top - panel.height - GAP)
          : below;
      const left = Math.max(
        GAP,
        Math.min(anchor.left, window.innerWidth - panel.width - GAP)
      );
      setPos({ top, left });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchorRef]);

  // Close on outside click / Escape (badge clicks are handled by its own toggle)
  useEffect(() => {
    const onPointerDown = (e) => {
      if (
        panelRef.current?.contains(e.target) ||
        anchorRef.current?.contains(e.target)
      )
        return;
      onClose();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [anchorRef, onClose]);

  return createPortal(
    <div
      ref={panelRef}
      style={pos ?? HIDDEN}
      className="fixed z-[60] w-60 overflow-hidden rounded-2xl border border-[#D9DBE5] bg-white p-2 shadow-xl"
    >
      <div className="mb-1.5 px-2.5 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
        Assign Roles
      </div>

      <div className="space-y-1">
        {ASSIGNABLE_ROLES.map((value) => {
          const role = ROLES[value];
          const Icon = role.icon;
          const isChecked = selectedRoles.includes(value);

          return (
            <div
              key={value}
              onClick={() => !isUpdating && setSelectedRoles((prev) => toggleRole(prev, value))}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 transition-colors ${
                isChecked
                  ? "bg-[#2E3192]/5 text-[#1A1A2E]"
                  : "text-gray-600 hover:bg-[#F7F8FA]"
              } ${isUpdating ? "cursor-not-allowed opacity-60" : ""}`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${role.badgeClass}`}>
                  <Icon size={14} strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-xs font-semibold leading-none">{role.longLabel}</p>
                  <p className="mt-0.5 text-[10px] text-gray-400">{role.description}</p>
                </div>
              </div>

              <div
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  isChecked
                    ? "border-[#2E3192] bg-[#2E3192] text-white"
                    : "border-gray-300 bg-white"
                }`}
              >
                {isChecked && <Check size={12} strokeWidth={2.5} />}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 px-1">
        <span className="text-[10px] italic text-amber-600">
          *Board & Admin are mutually exclusive
        </span>
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onSave(selectedRoles)}
          className="flex items-center gap-1.5 rounded-lg bg-[#2E3192] px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-[#1F2266] disabled:opacity-50"
        >
          {isUpdating && <Loader2 size={12} className="animate-spin" />}
          Apply
        </button>
      </div>
    </div>,
    document.body
  );
}
