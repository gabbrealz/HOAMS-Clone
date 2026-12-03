import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext.jsx";
import LoadingScreen from "#components/ui/loading-screen";

const LogoutContext = createContext(null);

export function LogoutProvider({ children }) {
  const { handleLogout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const inFlightRef = useRef(false);

  const logout = useCallback(async () => {
    if (inFlightRef.current) return; // ignore double clicks
    inFlightRef.current = true;
    setIsLoggingOut(true);

    try {
      await handleLogout();
    } finally {
      inFlightRef.current = false;
      setIsLoggingOut(false);
    }
  }, [handleLogout]);

  const value = useMemo(
    () => ({ logout, isLoggingOut }),
    [logout, isLoggingOut]
  );

  return (
    <LogoutContext.Provider value={value}>
      {children}

      {/* Blocks the current page (pointer, keyboard, scroll) until sign-out finishes */}
      {isLoggingOut && (
        <LoadingScreen
          message="Logging out..."
          subMessage="Please wait while we sign you out."
        />
      )}
    </LogoutContext.Provider>
  );
}

export function useLogout() {
  const context = useContext(LogoutContext);
  if (!context) {
    throw new Error("useLogout must be used inside <LogoutProvider>");
  }
  return context;
}