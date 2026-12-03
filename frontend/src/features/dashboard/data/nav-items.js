import {
  LayoutGrid,
  MessageSquareWarning,
  IdCard,
  Home,
  UserPen,
  UserPlus,
  Building2
} from "lucide-react";

// VERIFY: set each value to the path declared in App.jsx. They are the only
// route strings in this file; nothing else needs touching if one is wrong.
export const PATHS = {
  residentDashboard: "/resident/dashboard",
  residentAnnouncement: "/resident/announcement",
  announcementDetails: "/announcements",
  residentSubmitTicket: "/resident/concern",
  residentOngoingTickets: "/resident/tickets",
  adminDashboard: "/admin/dashboard",
  adminAnnouncement: "/admin/announcement",
  propertyList: "/admin/properties",
  adminResidents: "/admin/list",
  adminConcerns: "/admin/concerns",
  userAdminList: "/user-admin/list",
  userAdminCreate: "/user-admin/register-staff",
  residentUnits: "/resident/units"
};

/* Item shape: { id, label, icon, path }
 *  - path "#" -> placeholder (no route yet)
 * Settings, Log out and Profile are not nav items; Sidebar renders them itself. */

export const ADMIN_NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid, path: PATHS.adminDashboard },
  { id: "concerns", label: "Concerns", icon: MessageSquareWarning, path: PATHS.adminConcerns },
  {
    id: "announcement",
    label: "Announcements",
    icon: IdCard,
    path: PATHS.adminAnnouncement,
    matchPaths: [PATHS.adminAnnouncement, PATHS.announcementDetails],
  },
  { id: "property", label: "Property Management", icon: Building2, path: PATHS.propertyList },
  { id: "usermanage", label: "User Management", icon: UserPen, path: PATHS.adminResidents },
];

export const RESIDENT_NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid, path: PATHS.residentDashboard },
  {
    id: "concerns",
    label: "Concerns",
    icon: MessageSquareWarning,
    path: PATHS.residentSubmitTicket,
    matchPaths: [PATHS.residentSubmitTicket, PATHS.residentOngoingTickets],
  },
  {
    id: "announcement",
    label: "Announcements",
    icon: IdCard,
    path: PATHS.residentAnnouncement,
    matchPaths: [PATHS.residentAnnouncement, PATHS.announcementDetails],
  },
  { id: "units", label: "My Units", icon: Home, path: PATHS.residentUnits },
];

export const USER_ADMIN_NAV = [
  { id: "usermanage", label: "User Management", icon: UserPen, path: PATHS.userAdminList },
  { id: "useradd", label: "Admin Creation", icon: UserPlus, path: PATHS.userAdminCreate },
];