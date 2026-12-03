function FacebookIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function InstagramIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function ViberIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <path d="M15.2 13.6c-.2.6-1.1 1.1-1.6 1.2-.4.1-1 .1-1.6-.1a14.4 14.4 0 0 1-3.3-2.2 12.2 12.2 0 0 1-2.2-3.3c-.2-.6-.2-1.2-.1-1.6.1-.5.6-1.4 1.2-1.6.3-.1.6 0 .8.2l1.1 1.4c.2.2.2.5.1.8l-.4.8c-.1.2-.1.5.1.7.4.6.9 1.1 1.5 1.5.2.1.5.1.7-.1l.8-.4c.3-.1.6-.1.8.1l1.4 1.1c.2.2.3.5.2.8z" />
    </svg>
  );
}

function HotlineIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

const SOCIAL_ITEMS = [
  { name: "Facebook", Icon: FacebookIcon },
  { name: "Instagram", Icon: InstagramIcon },
  { name: "Viber", Icon: ViberIcon },
  { name: "Hotline", Icon: HotlineIcon },
];

export default function SocialIcons() {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {SOCIAL_ITEMS.map(({ name, Icon }) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          title={name}
          className="flex h-9 w-9 items-center justify-center border border-white/20 text-gray-300 transition-colors hover:border-white hover:text-white"
        >
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}