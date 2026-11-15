import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import type { RootState } from "../../store/store.ts";

interface PasswordChangeGateProps {
  children: ReactNode;
}

function PasswordChangeGate({ children }: PasswordChangeGateProps) {
  const { isAuthenticated, isInitialized, requiresPasswordChange } =
    useSelector((state: RootState) => state.auth);
  const location = useLocation();

  if (!isInitialized) {
    return null;
  }

  if (
    isAuthenticated &&
    requiresPasswordChange &&
    location.pathname !== "/change-password"
  ) {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

export default PasswordChangeGate;
