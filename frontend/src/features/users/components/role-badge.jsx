import { getRole } from "#utils/roles";

export default function RoleBadge({ role }) {
  const { label, badgeIcon: Icon, badgeClass } = getRole(role);

  return (
    <div className={`flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}>
      <Icon size={12} strokeWidth={1.8} />
      <span>{label}</span>
    </div>
  );
}
