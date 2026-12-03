import { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout, getAuthenticatedUser } from '#features/users';
import { setUnauthorizedHandler } from '#services/api-client';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session on initial page load / refresh
  useEffect(() => {
    let ignore = false;

    const fetchCurrentUser = async () => {
      try {
        const userData = await getAuthenticatedUser();
        if (!ignore) setUser(userData);
      } catch {
        if (!ignore) setUser(null);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    };

    fetchCurrentUser();
    return () => {
      ignore = true;
    };
  }, []);

  // Any request answered with 401 means the session is gone (expired token,
  // deactivated account): drop the local user and let the route guards redirect.
  useEffect(
    () =>
      setUnauthorizedHandler((error) => {
        setUser(null);
        toast.error(error);
      }),
    [toast]
  );

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      // The cookie is HttpOnly, so the session is only really over once the
      // server says so. Stay signed in instead of pretending.
      toast.error(err, { fallback: "Couldn't sign you out. Try again." });
      return;
    }

    setUser(null);
    navigate("/");
  };

  // Check if user has ANY of the specified roles
  const hasAnyRole = (requiredRoles = []) => {
    if (!user || !user.roles) return false;
    if (requiredRoles.length === 0) return true; // No specific role required

    return requiredRoles.some((role) => user.roles.includes(role));
  };

  return (
    <AuthContext.Provider value={{ user, setUser, isLoading, hasAnyRole, handleLogout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
