/* Placeholder data. The resident dashboard uses the real API (getResidentDashboard); the
 * admin dashboard still renders these. They have the same shapes as the app models in
 * services/mappers.js, so the cards work with either. */

export const ANNOUNCEMENTS = [
  {
    id: 1,
    categoryLabel: "Community",
    createdAt: "2026-05-05T09:00:00+08:00",
    title: "Water interruption schedule for Phase 15",
    contentSummary:
      "Lorem ipsum dolor sit amet, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation.",
    imageUrls: [],
  },
  {
    id: 2,
    categoryLabel: "Maintenance",
    createdAt: "2026-05-03T09:00:00+08:00",
    title: "Elevator maintenance in Building C",
    contentSummary:
      "Lorem ipsum dolor sit amet, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation.",
    imageUrls: [],
  },
  {
    id: 3,
    categoryLabel: "Events",
    createdAt: "2026-04-28T09:00:00+08:00",
    title: "Homeowners' general assembly",
    contentSummary:
      "Lorem ipsum dolor sit amet, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation.",
    imageUrls: [],
  },
];

export const ACTIVITY = [
  { id: 1, label: "Renter documents received", createdAt: "2026-05-05T09:14:00+08:00" },
  { id: 2, label: "Complaint submitted", createdAt: "2026-05-05T09:14:00+08:00" },
  { id: 3, label: "Complaint solved", createdAt: "2026-05-05T09:14:00+08:00" },
  { id: 4, label: "Renter documents received", createdAt: "2026-05-05T09:14:00+08:00" },
  { id: 5, label: "Complaint submitted", createdAt: "2026-05-05T09:14:00+08:00" },
  { id: 6, label: "Complaint solved", createdAt: "2026-05-05T09:14:00+08:00" },
];

export const UNITS = [
  { id: 1, name: "Blk 3 Lot 5 - Phase 15", status: "Owner-occupied" },
  { id: 2, name: "Blk 3 Lot 5 - Phase 17", status: "For rent" },
  { id: 3, name: "Blk 3 Lot 5 - Phase 19", status: "Owner-occupied" },
];

export const CONCERNS = [
  {
    id: 1,
    ticketCode: "1-001",
    descriptionPreview: "Leaking pipe",
    createdAt: "2026-05-01T09:00:00+08:00",
    priority: "high",
    priorityLabel: "High",
    status: "resolved",
    statusLabel: "Resolved",
  },
  {
    id: 2,
    ticketCode: "1-002",
    descriptionPreview: "Noisy neighbor",
    createdAt: "2026-04-27T09:00:00+08:00",
    priority: "low",
    priorityLabel: "Low",
    status: "pending",
    statusLabel: "Pending",
  },
  {
    id: 3,
    ticketCode: "1-003",
    descriptionPreview: "Broken gate",
    createdAt: "2026-04-20T09:00:00+08:00",
    priority: "medium",
    priorityLabel: "Medium",
    status: "closed",
    statusLabel: "Closed",
  },
  {
    id: 4,
    ticketCode: "1-004",
    descriptionPreview: "Streetlight out",
    createdAt: "2026-04-15T09:00:00+08:00",
    priority: "high",
    priorityLabel: "High",
    status: "resolved",
    statusLabel: "Resolved",
  },
];

// Keyed by the API's raw values (the labels to show come from the API too).
export const STATUS_STYLES = {
  new: "bg-[#EEF0F7] text-gray-600",
  pending: "bg-[#FFF5D6] text-[#8A6A00]",
  resolved: "bg-[#E7F3EE] text-[#287A5A]",
  closed: "bg-[#EEF0F7] text-gray-500",
};

export const PRIORITY_STYLES = {
  high: "bg-[#FBE8E8] text-[#A33A3A]",
  medium: "bg-[#FFF5D6] text-[#8A6A00]",
  low: "bg-[#E8EEF9] text-[#365A9B]",
};
