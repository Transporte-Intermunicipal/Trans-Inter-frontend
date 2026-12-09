import { useAuthStore } from '../store/authStore';

export function useAuth() {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const hasHydratedSession = useAuthStore((state) => state.hasHydratedSession);
  const loading = useAuthStore((state) => state.loading);
  const error = useAuthStore((state) => state.error);
  const sessionNotice = useAuthStore((state) => state.sessionNotice);

  const register = useAuthStore((state) => state.register);
  const login = useAuthStore((state) => state.login);
  const fetchMe = useAuthStore((state) => state.fetchMe);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const forgotPassword = useAuthStore((state) => state.forgotPassword);
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const changePassword = useAuthStore((state) => state.changePassword);
  const verifyEmail = useAuthStore((state) => state.verifyEmail);
  const resendVerification = useAuthStore((state) => state.resendVerification);
  const logout = useAuthStore((state) => state.logout);
  const logoutAll = useAuthStore((state) => state.logoutAll);
  const clearSession = useAuthStore((state) => state.clearSession);
  const clearError = useAuthStore((state) => state.clearError);
  const clearSessionNotice = useAuthStore((state) => state.clearSessionNotice);

  return {
    user,
    token,
    refreshToken,
    isAuthenticated,
    isHydrating,
    hasHydratedSession,
    loading,
    error,
    sessionNotice,
    register,
    login,
    fetchMe,
    hydrateSession,
    forgotPassword,
    resetPassword,
    changePassword,
    verifyEmail,
    resendVerification,
    logout,
    logoutAll,
    clearSession,
    clearError,
    clearSessionNotice,
  };
}
