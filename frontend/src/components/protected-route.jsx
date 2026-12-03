import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingScreen from "#components/ui/loading-screen";
import { useAuth } from '#contexts/AuthContext';

export const ProtectedRoute = ({ allowedRoles = [] }) => {
  const { user, isLoading, hasAnyRole } = useAuth();
  const location = useLocation();

  // 1. Session check in progress: block the screen with the overlay (no redirect, no flicker).
  //    The protected page is deliberately not mounted yet: until the session is confirmed we
  //    don't know who this is or whether they're allowed in, and the pages read `user` right away.
  if (isLoading) {
    return <LoadingScreen />;
  }

  // 2. Redirect unauthenticated users to /login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Check if user holds at least ONE allowed role
  if (allowedRoles.length > 0 && !hasAnyRole(allowedRoles)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // 4. Access Granted
  return <Outlet />;
};