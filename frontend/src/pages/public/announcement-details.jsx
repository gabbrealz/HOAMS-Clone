import { useLocation, useNavigate, useParams } from "react-router-dom";
import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import AuthShell from "#layouts/auth-shell";
import LoadingScreen from "#components/ui/loading-screen";
import { ADMIN_NAV, PATHS, RESIDENT_NAV, USER_ADMIN_NAV } from "#features/dashboard";
import { AnnouncementDetails } from "#features/announcements";
import { usePageTitle } from "#hooks/use-page-title";
import { useAuth } from "#contexts/AuthContext";
import { getDashboardPath } from "#utils/navigation";

const STAFF_ROLES = ["administrative_staff", "board_member"];


export default function AnnouncementDetailsPage() {
  usePageTitle("Announcement");
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, hasAnyRole } = useAuth();

  // Same wait as the protected pages: don't guess who this is before the session is known.
  if (isLoading) return <LoadingScreen />;

  const canManage = hasAnyRole(STAFF_ROLES);
  const viewer = canManage
    ? { nav: ADMIN_NAV, board: PATHS.adminAnnouncement }
    : hasAnyRole(["resident"])
      ? { nav: RESIDENT_NAV, board: PATHS.residentAnnouncement }
      : hasAnyRole(["user_administrator"])
        ? { nav: USER_ADMIN_NAV, board: getDashboardPath(user) }
        : null;

  // Opened from a board, Back returns to it exactly as it was (search, filter, page). Opened
  // from an email or a link there is no history to go back to, so it goes to the viewer's own board.
  const backTo = location.state?.backTo ?? viewer?.board ?? "/";

  const details = (
    <AnnouncementDetails
      id={id}
      canManage={canManage}
      signedIn={Boolean(user)}
      onBack={viewer ? () => navigate(backTo) : undefined}
      onDeleted={() => navigate(backTo, { replace: true })}
      // After signing in, the login page brings them back here.
      onSignIn={user ? undefined : () => navigate("/login", { state: { from: location } })}
    />
  );

  if (!viewer) {
    return (
      <AuthShell onBack={() => navigate("/")} maxWidthClassName="max-w-3xl">
        <div className="overflow-hidden rounded-3xl bg-white p-5 shadow-2xl shadow-black/20 sm:p-8">
          {details}
        </div>
      </AuthShell>
    );
  }

  return (
    <DashboardShell sidebar={<Sidebar items={viewer.nav} />}>
      <DashboardHeader
        title="Announcement"
        subtitle={canManage ? "Manage community announcements" : "View community announcements"}
      />

      <section className="w-full pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-20">
        <div className="overflow-hidden rounded-3xl bg-white p-5 shadow-sm sm:p-8">{details}</div>
      </section>
    </DashboardShell>
  );
}
