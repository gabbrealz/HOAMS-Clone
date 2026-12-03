import { ChevronDown, Loader2 } from "lucide-react";
import { getRole, normalizeRoles } from "#utils/roles";

export default function RoleBadges({ roles = [], isEditing, onClick, isUpdating }) {
  const normalizedRoles = normalizeRoles(roles);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isUpdating}
      className="group flex items-center gap-1.5 rounded-2xl border border-gray-200 bg-white p-1.5 transition-all hover:border-[#2E3192]/40 disabled:opacity-50"
    >
      <div className="flex flex-wrap items-center gap-1">
        {isUpdating ? (
          <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-gray-500">
            <Loader2 size={11} className="animate-spin" /> Updating...
          </span>
        ) : (
          normalizedRoles.map((role) => {
            const { label, badgeIcon: Icon, badgeClass } = getRole(role);
            return (
              <span key={role} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                <Icon size={11} strokeWidth={1.8} />
                {label}
              </span>
            );
          })
        )}
      </div>

      <ChevronDown
        size={12}
        strokeWidth={2}
        className={`ml-1 text-gray-400 transition-transform ${
          isEditing ? "rotate-180" : ""
        }`}
      />
    </button>
  );
}
