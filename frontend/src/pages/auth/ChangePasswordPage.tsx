import AuthCard from "../../components/auth/AuthCard.tsx";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store.ts";
import ChangePasswordForm from "../../components/auth/ChangePasswordForm.tsx";

function ChangePasswordPage() {
  const requiresPasswordChange = useSelector(
    (state: RootState) => state.auth.requiresPasswordChange,
  );

  const description = requiresPasswordChange
    ? "For security reasons, please set a new password to access your account."
    : "Enter your current password and choose a new secure password.";

  return (
    <AuthCard
      title={"Change Password"}
      description={description}
      children={<ChangePasswordForm />}
    />
  );
}

export default ChangePasswordPage;
