import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ChangePasswordPage } from '../pages/auth/ChangePasswordPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { ManagementPlaceholderPage } from '../pages/gestion/ManagementPlaceholderPage';
import { AccountPage } from '../pages/pasajero/AccountPage';
import { HomePage } from '../pages/publico/HomePage';
import { NotFoundPage } from '../pages/publico/NotFoundPage';
import { GuestRoute, ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />

        {/* Rutas públicas solo para invitados */}
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Restablecimiento por token en #token=... (accesible incluso si hubiese enlace directo) */}
        <Route path="/restablecer-password" element={<ResetPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Rutas autenticadas generales */}
        <Route element={<ProtectedRoute />}>
          <Route path="/cuenta" element={<AccountPage />} />
          <Route path="/cuenta/cambiar-password" element={<ChangePasswordPage />} />
        </Route>

        {/* Rutas restringidas por rol */}
        <Route element={<RoleRoute allowedRoles={['administrador', 'operador']} />}>
          <Route path="/panel" element={<ManagementPlaceholderPage />} />
        </Route>

        <Route element={<RoleRoute allowedRoles={['administrador']} />}>
          <Route path="/panel/admin" element={<ManagementPlaceholderPage adminOnly />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
