import { LayoutGrid, ShieldCheck, UserRound, UserRoundCog } from "lucide-react";

// label      -> short badge text      longLabel -> dropdown row title
// badgeClass -> pill colors           badgeIcon -> icon inside the pill (tables)
// icon       -> dropdown row icon     iconClass -> round icon bubble (dropdown)
export const ROLES = {
  resident: {
    value: "resident",
    label: "Resident",
    longLabel: "Resident",
    description: "Standard resident access",
    icon: UserRound,
    badgeIcon: UserRound,
    badgeClass: "border-[#E1E3E8] bg-[#F7F8FA] text-gray-600",
  },
  board_member: {
    value: "board_member",
    label: "Board",
    longLabel: "Board Member",
    description: "HOA Board duties",
    icon: ShieldCheck,
    badgeIcon: ShieldCheck,
    badgeClass: "border-[#E8D98A] bg-[#FFF9D9] text-[#6F5B00]",
  },
  administrative_staff: {
    value: "administrative_staff",
    label: "Admin",
    longLabel: "Administrative Staff",
    description: "System administration",
    icon: ShieldCheck,
    badgeIcon: ShieldCheck,
    badgeClass: "border-[#D8D9F2] bg-[#F0F1FB] text-[#2E3192]",
  },
  user_administrator: {
    value: "user_administrator",
    label: "User Admin",
    longLabel: "User Administrator",
    description: "User management",
    icon: UserRoundCog,
    badgeIcon: UserRoundCog,
    badgeClass: "border-[#CDE6DC] bg-[#EEF8F3] text-[#1E6B4B]",
  },
};

// Roles the dropdown lets an admin assign (user_administrator is not assignable here).
export const ASSIGNABLE_ROLES = ["resident", "board_member", "administrative_staff"];

const MUTUALLY_EXCLUSIVE = ["board_member", "administrative_staff"];
const ALIASES = { board: "board_member", admin: "administrative_staff" };

export const canonicalRole = (role) => ALIASES[role] ?? role;

export const getRole = (role) => ROLES[canonicalRole(role)] ?? ROLES.resident;

export const normalizeRoles = (roles) => Array.from(new Set((Array.isArray(roles) ? roles : [roles]).map(canonicalRole)));

export function toggleRole(current, value) {
  if (current.includes(value)) {
    const next = current.filter((r) => r !== value);
    return next.length ? next : ["resident"];
  }

  const next = [...current, value];
  return MUTUALLY_EXCLUSIVE.includes(value)
    ? next.filter((r) => r === value || !MUTUALLY_EXCLUSIVE.includes(r))
    : next;
}