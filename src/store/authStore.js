import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  changePassword as apiChangePassword,
  forgotPassword as apiForgotPassword,
  getMe as apiGetMe,
  loginUser as apiLoginUser,
  logoutAllSessions as apiLogoutAllSessions,
  logoutSession as apiLogoutSession,
  refreshSession as apiRefreshSession,
  registerUser as apiRegisterUser,
  resendVerification as apiResendVerification,
  resetPassword as apiResetPassword,
  verifyEmail as apiVerifyEmail,
} from '../api/auth';
import { configureApiAuth } from '../api/client';

const AUTH_STORAGE_KEY = 'trans-inter-auth-session';
let refreshInFlightPromise = null;

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      isHydrating: false,
      hasHydratedSession: false,
      loading: false,
      error: null,
      sessionNotice: null,

      clearError: () => set({ error: null }),
      clearSessionNotice: () => set({ sessionNotice: null }),

      clearSession: (notice = null) =>
        set({
          user: null,
          token: null,
          refreshToken: null,
          isAuthenticated: false,
          isHydrating: false,
          hasHydratedSession: true,
          error: null,
          sessionNotice: notice,
        }),

      refreshAccessToken: async () => {
        if (refreshInFlightPromise) {
          return refreshInFlightPromise;
        }

        const currentRefreshToken = get().refreshToken;
        if (!currentRefreshToken) {
          return null;
        }

        refreshInFlightPromise = (async () => {
          try {
            const pair = await apiRefreshSession({ refresh_token: currentRefreshToken });
            set((state) => ({
              token: pair.access_token,
              refreshToken: pair.refresh_token || state.refreshToken,
              user: pair.usuario ?? state.user,
              isAuthenticated: true,
              error: null,
            }));
            return pair.access_token;
          } catch {
            return null;
          } finally {
            refreshInFlightPromise = null;
          }
        })();

        return refreshInFlightPromise;
      },

      hydrateSession: async () => {
        const currentToken = get().token;
        const currentRefreshToken = get().refreshToken;
        if (!currentToken && !currentRefreshToken) {
          set({
            user: null,
            isAuthenticated: false,
            isHydrating: false,
            hasHydratedSession: true,
          });
          return null;
        }

        set({ isHydrating: true, error: null });
        try {
          if (!currentToken && currentRefreshToken) {
            const refreshed = await get().refreshAccessToken();
            if (!refreshed) {
              get().clearSession('Tu sesión ha expirado. Inicia sesión nuevamente.');
              return null;
            }
          }
          const user = await apiGetMe();
          set({
            user,
            isAuthenticated: true,
            isHydrating: false,
            hasHydratedSession: true,
          });
          return user;
        } catch (err) {
          if (err?.status === 401) {
            get().clearSession('Tu sesión ha expirado. Inicia sesión nuevamente.');
          } else {
            set({
              isHydrating: false,
              hasHydratedSession: true,
            });
          }
          return null;
        }
      },

      register: async (formData) => {
        set({ loading: true, error: null });
        try {
          const usuario = await apiRegisterUser(formData);
          set({ loading: false });
          return usuario;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo completar el registro.' });
          throw err;
        }
      },

      login: async ({ correo, password }) => {
        set({ loading: true, error: null, sessionNotice: null });
        try {
          const data = await apiLoginUser({ correo, password });
          set({
            token: data.access_token,
            refreshToken: data.refresh_token || null,
            user: data.usuario,
            isAuthenticated: true,
            isHydrating: false,
            hasHydratedSession: true,
            loading: false,
            error: null,
            sessionNotice: null,
          });
          return data;
        } catch (err) {
          const safeMessage =
            err?.status === 401
              ? 'Credenciales inválidas'
              : err?.detail || 'No fue posible iniciar sesión.';
          set({ loading: false, error: safeMessage });
          throw err;
        }
      },

      fetchMe: async () => {
        set({ loading: true, error: null });
        try {
          const user = await apiGetMe();
          set({
            user,
            isAuthenticated: true,
            loading: false,
          });
          return user;
        } catch (err) {
          set({ loading: false });
          throw err;
        }
      },

      forgotPassword: async (correo) => {
        set({ loading: true, error: null });
        try {
          const data = await apiForgotPassword({ correo });
          set({ loading: false });
          return data;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo procesar la solicitud.' });
          throw err;
        }
      },

      resetPassword: async ({ token, nueva_password }) => {
        set({ loading: true, error: null });
        try {
          const data = await apiResetPassword({ token, nueva_password });
          set({ loading: false });
          return data;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo restablecer la contraseña.' });
          throw err;
        }
      },

      changePassword: async ({ password_actual, password_nueva }) => {
        set({ loading: true, error: null });
        try {
          const data = await apiChangePassword({ password_actual, password_nueva });
          set({
            token: data.access_token,
            refreshToken: data.refresh_token ?? null,
            isAuthenticated: true,
            loading: false,
            error: null,
          });
          return data;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo cambiar la contraseña.' });
          throw err;
        }
      },

      verifyEmail: async ({ token }) => {
        set({ loading: true, error: null });
        try {
          const data = await apiVerifyEmail({ token });
          set({ loading: false });
          return data;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo verificar el correo.' });
          throw err;
        }
      },

      resendVerification: async (correo) => {
        set({ loading: true, error: null });
        try {
          const data = await apiResendVerification({ correo });
          set({ loading: false });
          return data;
        } catch (err) {
          set({ loading: false, error: err?.detail || 'No se pudo reenviar la verificación.' });
          throw err;
        }
      },

      logout: async () => {
        const currentRefreshToken = get().refreshToken;
        if (currentRefreshToken) {
          await apiLogoutSession({ refresh_token: currentRefreshToken }).catch(() => null);
        }
        get().clearSession(null);
      },

      logoutAll: async () => {
        set({ loading: true, error: null });
        try {
          await apiLogoutAllSessions();
        } finally {
          set({ loading: false });
        }
        get().clearSession('Se cerraron todas tus sesiones activas.');
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      // Persistimos tokens de sesión; nunca contraseñas ni datos de pago.
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
      }),
    }
  )
);

configureApiAuth({
  getToken: () => useAuthStore.getState().token,
  onRefresh: () => useAuthStore.getState().refreshAccessToken(),
  onUnauthorized: () => {
    const state = useAuthStore.getState();
    if (state.token || state.refreshToken || state.isAuthenticated) {
      state.clearSession('Tu sesión ha expirado o dejó de ser válida. Inicia sesión nuevamente.');
    }
  },
});
