export const NAV_LINKS = [
  { href: "#about", label: "About Us" },
  {
    href: "#announcements",
    label: "Announcements",
    children: [
      { href: "#announcements", label: "All Announcements" },
      { href: "#facilities-events", label: "Facilities & Events" },
    ],
  },
  { href: "#contact", label: "Contact Us" },
];

export const ABOUT_CONTENT = {
  eyebrow: "About the Community",
  heading: "Get to Know Magallanes Village",
  intro:
    "Magallanes Village is a 50-hectare premier residential community governed by an elected seven-member Board of Governors and supported by a dedicated 29-person regular staff across administration, maintenance, and sanitation.",
  details: [
    "Every lot owner automatically becomes a member of the Magallanes Village Association, upholding shared regulations for sanitation, security, and general welfare.",
    "Protected by a strict Deed of Restrictions, properties are reserved exclusively for residential use—prohibiting commercial activity inside the village to preserve its peaceful, neighborhood character.",
    "Home to a diverse, distinguished community—including public officials and a 25% expatriate population from the US, Nigeria, Israel, Iran, Taiwan, China, and South Korea.",
  ],
  highlights: [
    { value: "50 ha", label: "Total Land Area" },
    { value: "824", label: "Residential Lots" },
    { value: "25%", label: "Expatriate Residents" },
    { value: "7", label: "Elected Governors" },
  ],
  visionMission: {
    title: "Our Vision & Mission",
    vision: {
      label: "Vision Statement",
      text: "To be a premier, secure, and sustainable residential community that upholds property values, fosters a harmonious quality of life, and sets the standard for progressive neighborhood governance.",
    },
    mission: {
      label: "Mission Statement",
      lead: "The Magallanes Village Association is committed to:",
      pillars: [
        {
          title: "Community Safety & Security",
          text: "Ensuring a safe, peaceful, and well-guarded environment for all residents and guests through robust access control and proactive security protocols.",
        },
        {
          title: "Infrastructure & Estate Preservation",
          text: "Maintaining and upgrading village roads, drainage, utilities, and sports facilities to protect property values and enhance living standards.",
        },
        {
          title: "Responsive & Transparent Governance",
          text: "Delivering efficient administrative services, sound fiscal management, and open communication to serve the needs of the community.",
        },
        {
          title: "Environmental Responsibility & Order",
          text: "Promoting clean, green, and sustainable community practices while enforcing fair village rules and zoning guidelines.",
        },
        {
          title: "Community Inclusivity & Harmony",
          text: "Fostering a united, respectful, and vibrant neighborhood environment through community engagement and active resident participation.",
        },
      ],
    },
  },
};

export const FACILITIES = [
  {
    id: 1,
    name: "MVA Office",
    image: "/assets/facilities/mva-office.jpg",
    tag: "Facility",
    description: "Association management office for resident concerns, permits, and inquiries.",
  },
  {
    id: 2,
    name: "Basketball Court",
    image: "/assets/facilities/basketball-court.jpg",
    tag: "Facility",
    description: "Covered court open for scheduled games and practice.",
  },
  {
    id: 3,
    name: "Tennis Court",
    image: "/assets/facilities/tennis-court.jpg",
    tag: "Facility",
    description: "Well-maintained courts available for reservation by residents and guests.",
  },
  // {
  //   id: 4,
  //   name: "Clubhouse",
  //   // image: "/assets/facilities/clubhouse.jpg",
  //   tag: "Facility",
  //   description: "Function hall available for resident events and gatherings.",
  // },
  {
    id: 5,
    name: "Halloween Party",
    image: "/assets/facilities/halloween-party.jpg",
    tag: "Event",
    description: "Annual costumed celebration with trick-or-treating and spooky activities for all ages.",
  },
  {
    id: 6,
    name: "Christmas Party",
    image: "/assets/facilities/christmas-party.jpg",
    tag: "Event",
    description: "Festive holiday gathering with lights, carols, and seasonal treats for the community.",
  },
];

export const FEATURED_ANNOUNCEMENT = {
  category: "Featured Notice",
  title: "Important Guidelines for Community Residents & Visitors",
  date: "October 14, 2026",
  author: "Management",
  image: "/assets/announcement/gate-2.jpg",
  description:
    "Please review the latest community guidelines and reminders regarding residents, visitors, and access to shared community areas.",
};

export const SIDE_ANNOUNCEMENTS = [
  {
    id: 1,
    category: "Community",
    title: "Annual Membership Meeting Schedule",
    date: "Oct 12, 2026",
    author: "HOA Board",
    image: "/assets/announcement/annual-membership-meeting.jpg",
  },
  {
    id: 2,
    category: "Maintenance",
    title: "Scheduled Water Service Interruption Advisory",
    date: "Oct 01, 2026",
    author: "Management",
    image: "/assets/announcement/manila-water-advisory.jpg",
  },
  {
    id: 3,
    category: "Community",
    title: "Christmas Party 2026",
    date: "Oct 08, 2026",
    author: "Security Team",
    image: "/assets/announcement/christmas-party.jpg",
  },
];

export const FOOTER_LINKS = [
  {
    heading: "Quick Links",
    items: ["About Us", "Announcements", "Facilities"],
  },
  {
    heading: "Support",
    items: ["Contact Management", "Security Office", "FAQ"],
  },
];
