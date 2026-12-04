import { Link } from "react-router-dom";

/* Small pieces the dashboard cards share. */

// A link when `to` is given, plain text otherwise, so a card can be shown with or without
// somewhere to go (the admin dashboard's cards have no destinations yet).
export function CardLink({ to, children }) {
  if (!to) return children;
  return (
    <Link to={to} className="hover:text-[#2E3192] focus-visible:text-[#2E3192]">
      {children}
    </Link>
  );
}

// Grey pulsing blocks shown while a card's data is loading.
export function SkeletonRows({ count = 3, className = "h-12" }) {
  return (
    <div className="flex flex-col gap-3 " role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`animate-pulse rounded-2xl bg-white/70 ${className}`} />
      ))}
    </div>
  );
}
