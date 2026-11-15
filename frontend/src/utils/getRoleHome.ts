import type { AuthState } from "../store/authSlice";

export const getRoleHome = (role: AuthState["role"]): string => {
  switch (role) {
    case "SUPER_ADMIN":
      return "/super-admin/dashboard";
    case "MERCHANT_ADMIN":
      return "/merchant/dashboard";
    case "MERCHANT_MANAGER":
      return "/merchant/plans";
    case "CUSTOMER":
      return "/explore";
    default:
      return "/";
  }
};
