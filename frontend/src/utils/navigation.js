const ROLE_PRIORITY = {
  user_administrator: 3,
  board_member: 2,
  administrative_staff: 2,
  resident: 1,
};

const ROLE_TO_PAGE_MAPPING = {
  user_administrator: "/user-admin/list",
  board_member: "/admin/dashboard",
  administrative_staff: "/admin/dashboard",
  resident: "/resident/dashboard"
}

export const getDashboardPath = (user) => {
  if (!user || !user.roles) return '/login';

  const known = user.roles.filter((role) => Object.hasOwn(ROLE_TO_PAGE_MAPPING, role));
  if (known.length === 0) return "/unauthorized";

  const highestRole = known.reduce((prev, role) =>
    ROLE_PRIORITY[role] > ROLE_PRIORITY[prev] ? role : prev
  );

  return ROLE_TO_PAGE_MAPPING[highestRole];
};

// Pages anyone who is signed in may open, whatever their role. Signing in from one of them
// (an announcement link in an email, say) goes back to it instead of the dashboard. Pages of
// one role's area are left out on purpose: another role would land on "unauthorized".
const SHARED_PATH_PREFIXES = ["/announcements/"];

// `from` is the location the person was sent away from (a router location object, as put
// in the state of the redirect to /login).
export const getPostLoginPath = (user, from) => {
  const dashboard = getDashboardPath(user);
  if (dashboard === "/login" || dashboard === "/unauthorized") return dashboard;

  const pathname = from?.pathname;
  if (typeof pathname !== "string" || !SHARED_PATH_PREFIXES.some((p) => pathname.startsWith(p))) {
    return dashboard;
  }
  return `${pathname}${from.search ?? ""}${from.hash ?? ""}`;
};
