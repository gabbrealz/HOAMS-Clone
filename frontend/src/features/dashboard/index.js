// API
export { getResidentDashboard, getStaffDashboard } from "./services/dashboard-api";

// Hooks
export { useResidentDashboard } from "./hooks/use-resident-dashboard";
export { useStaffDashboard } from "./hooks/use-staff-dashboard";

// Components
export { default as ActivityCard } from "./components/activity-card";
export { default as AnnouncementsCard } from "./components/announcements-card";
export { default as ConcernsCard } from "./components/concerns-card";
export { default as MyUnitsCard } from "./components/my-units-card";

export { default as StaffActivityCard } from "./components/staff-activity-card";
export { default as StaffConcernsCard } from "./components/staff-concerns-card";
export { default as PendingRegistrationsCard } from "./components/pending-registrations-card";

export { ADMIN_NAV, RESIDENT_NAV, USER_ADMIN_NAV, PATHS } from "./data/nav-items";
