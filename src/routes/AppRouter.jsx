import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ChangePasswordPage } from '../pages/auth/ChangePasswordPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { FleetCatalogPage } from '../pages/gestion/FleetCatalogPage';
import { FleetRadarPage } from '../pages/gestion/FleetRadarPage';
import { PanelDashboardPage } from '../pages/gestion/PanelDashboardPage';
import { AccountPage } from '../pages/pasajero/AccountPage';
import { HomePage } from '../pages/publico/HomePage';
import { NotFoundPage } from '../pages/publico/NotFoundPage';
import { TripDetailPage } from '../pages/publico/TripDetailPage';
import { TripsExplorePage } from '../pages/publico/TripsExplorePage';
import { GuestRoute, ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/viajes" element={<TripsExplorePage />} />
        <Route path="/viajes/:id" element={<TripDetailPage />} />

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

        {/* Rutas restringidas por rol (operador y administrador) */}
        <Route element={<RoleRoute allowedRoles={['administrador', 'operador']} />}>
          <Route path="/panel" element={<PanelDashboardPage />} />
          <Route path="/panel/radar" element={<FleetRadarPage />} />
        </Route>

        {/* Rutas exclusivas de administrador */}
        <Route element={<RoleRoute allowedRoles={['administrador']} />}>
          <Route path="/panel/admin" element={<PanelDashboardPage adminOnly />} />
          <Route path="/panel/flota" element={<FleetCatalogPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
