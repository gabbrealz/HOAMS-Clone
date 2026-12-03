import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingScreen from "#components/ui/loading-screen";
import { useAuth } from '#contexts/AuthContext';
import { getPostLoginPath } from '#utils/navigation';

export const GuestRoute = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  // Session confirmed and the user is already logged in: send them to their dashboard, or back
  // to the shared page (an announcement link) they were sent here from.
  if (!isLoading && user) {
    return <Navigate to={getPostLoginPath(user, location.state?.from)} replace />;
  }

  // Guest pages don't need any user data, so the requested page renders right away.
  // While the session check runs, a blocking overlay sits on top of it.
  return (
    <>
      <Outlet />
      {isLoading && <LoadingScreen />}
    </>
  );
};