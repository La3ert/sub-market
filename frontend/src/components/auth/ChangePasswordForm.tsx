import { type SyntheticEvent, useState } from "react";
import Input from "../shared/Input.tsx";
import { AuthService } from "../../services/auth.service.ts";
import { message } from "antd";
import Button from "../shared/Button.tsx";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { passwordChanged, logout } from "../../store/authSlice.ts";
import { getRoleHome } from "../../utils/getRoleHome.ts";
import type { RootState } from "../../store/store.ts";

const LockIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
    />
  </svg>
);

function ChangePasswordForm() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [messageApi, contextHolder] = message.useMessage();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const role = useSelector((state: RootState) => state.auth.role);

  const handleChangePassword = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      await messageApi.error("Password must be at least 8 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      await messageApi.error("Passwords don't match");
      return;
    }

    setIsLoading(true);

    try {
      await AuthService.changePassword({ oldPassword, newPassword });
      await messageApi.success("Password changed successfully!");

      dispatch(passwordChanged());
      navigate(getRoleHome(role));
    } catch (error) {
      if (error instanceof Error) {
        await messageApi.error(error.message);
      } else {
        await messageApi.error("Unexpected error occurred.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  return (
    <form className="change-password-form" onSubmit={handleChangePassword}>
      {contextHolder}

      <Input
        type="password"
        placeholder="Old Password"
        icon={LockIcon}
        value={oldPassword}
        onChange={(e) => setOldPassword(e.target.value)}
        required
      />

      <Input
        type="password"
        placeholder="New Password"
        icon={LockIcon}
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        required
      />

      <Input
        type="password"
        placeholder="Confirm New Password"
        icon={LockIcon}
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        required
      />

      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Changing..." : "Change Password"}
      </Button>

      <button
        type="button"
        onClick={handleLogout}
        className="change-password-form__logout-btn"
      >
        Logout
      </button>
    </form>
  );
}

export default ChangePasswordForm;
