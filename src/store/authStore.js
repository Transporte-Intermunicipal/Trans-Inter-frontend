import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  changePassword as apiChangePassword,
  forgotPassword as apiForgotPassword,
  getMe as apiGetMe,
  loginUser as apiLoginUser,
  registerUser as apiRegisterUser,
  resetPassword as apiResetPassword,
} from '../api/auth';
import { configureApiAuth } from '../api/client';

const AUTH_STORAGE_KEY = 'trans-inter-auth-session';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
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
          isAuthenticated: false,
          isHydrating: false,
          hasHydratedSession: true,
          error: null,
          sessionNotice: notice,
        }),

      hydrateSession: async () => {
        const currentToken = get().token;
        if (!currentToken) {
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

      logout: () => {
        get().clearSession(null);
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      // Persistimos únicamente el token de acceso en sesión del navegador; nunca contraseñas ni datos de pago.
      partialize: (state) => ({
        token: state.token,
      }),
    }
  )
);

configureApiAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => {
    const state = useAuthStore.getState();
    if (state.token || state.isAuthenticated) {
      state.clearSession('Tu sesión ha expirado o dejó de ser válida. Inicia sesión nuevamente.');
    }
  },
});
