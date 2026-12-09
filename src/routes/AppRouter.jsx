import { Component, Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from '../pages/publico/HomePage';
import { GuestRoute, ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

function lazyNamed(loader, exportName) {
  return lazy(() => loader().then((mod) => ({ default: mod[exportName] })));
}

const TripsExplorePage = lazyNamed(() => import('../pages/publico/TripsExplorePage'), 'TripsExplorePage');
const TripDetailPage = lazyNamed(() => import('../pages/publico/TripDetailPage'), 'TripDetailPage');
const NotFoundPage = lazyNamed(() => import('../pages/publico/NotFoundPage'), 'NotFoundPage');

const LoginPage = lazyNamed(() => import('../pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('../pages/auth/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyNamed(() => import('../pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('../pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const VerifyEmailPage = lazyNamed(() => import('../pages/auth/VerifyEmailPage'), 'VerifyEmailPage');
const ChangePasswordPage = lazyNamed(() => import('../pages/auth/ChangePasswordPage'), 'ChangePasswordPage');

const AccountPage = lazyNamed(() => import('../pages/pasajero/AccountPage'), 'AccountPage');
const ActiveReservaCheckoutPage = lazyNamed(
  () => import('../pages/pasajero/ActiveReservaCheckoutPage'),
  'ActiveReservaCheckoutPage'
);
const SimulatorCheckoutPage = lazyNamed(
  () => import('../pages/pasajero/SimulatorCheckoutPage'),
  'SimulatorCheckoutPage'
);
const MyPurchasesPage = lazyNamed(() => import('../pages/pasajero/MyPurchasesPage'), 'MyPurchasesPage');
const MyTicketsPage = lazyNamed(() => import('../pages/pasajero/MyTicketsPage'), 'MyTicketsPage');

const PanelDashboardPage = lazyNamed(() => import('../pages/gestion/PanelDashboardPage'), 'PanelDashboardPage');
const BoardingPage = lazyNamed(() => import('../pages/gestion/BoardingPage'), 'BoardingPage');
const FleetRadarPage = lazyNamed(() => import('../pages/gestion/FleetRadarPage'), 'FleetRadarPage');
const FleetCatalogPage = lazyNamed(() => import('../pages/gestion/FleetCatalogPage'), 'FleetCatalogPage');
const AdminCenterPage = lazyNamed(() => import('../pages/gestion/AdminCenterPage'), 'AdminCenterPage');

function RouteLoader() {
  return (
    <div className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6 text-sm text-[#72817a]">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-2xl border border-[#e3e7df] bg-white px-6 py-4 shadow-sm"
      >
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#c5d3bf] border-t-[#143c35]"
          aria-hidden="true"
        />
        <span>Cargando vista…</span>
      </div>
    </div>
  );
}

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6 text-center">
          <div className="max-w-md space-y-4 rounded-2xl border border-[#e3e7df] bg-white p-6 shadow-xs">
            <h1 className="font-serif text-xl font-semibold text-[#172e2a]">
              No pudimos abrir esta sección
            </h1>
            <p className="text-xs text-[#72817a]">
              Verifica tu conexión e inténtalo de nuevo para cargar los recursos de la vista.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#143c35] px-4 py-2 text-xs font-bold text-white hover:bg-[#245d4f]"
            >
              Recargar página
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
        <Suspense fallback={<RouteLoader />}>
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

            {/* Restablecimiento y verificación por token en #token=... */}
            <Route path="/restablecer-password" element={<ResetPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verificar-correo" element={<VerifyEmailPage />} />
            <Route path="/verificar-email" element={<VerifyEmailPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Rutas autenticadas generales */}
            <Route element={<ProtectedRoute />}>
              <Route path="/cuenta" element={<AccountPage />} />
              <Route path="/cuenta/cambiar-password" element={<ChangePasswordPage />} />
              <Route path="/reservas/activa" element={<ActiveReservaCheckoutPage />} />
              <Route path="/reservas/:id" element={<ActiveReservaCheckoutPage />} />
              <Route path="/simulador-pago/:referencia" element={<SimulatorCheckoutPage />} />
              <Route path="/mis-compras" element={<MyPurchasesPage />} />
              <Route path="/mis-tiquetes" element={<MyTicketsPage />} />
            </Route>

            {/* Rutas restringidas por rol (operador y administrador) */}
            <Route element={<RoleRoute allowedRoles={['administrador', 'operador']} />}>
              <Route path="/panel" element={<PanelDashboardPage />} />
              <Route path="/panel/abordaje" element={<BoardingPage />} />
              <Route path="/panel/radar" element={<FleetRadarPage />} />
            </Route>

            {/* Rutas exclusivas de administrador */}
            <Route element={<RoleRoute allowedRoles={['administrador']} />}>
              <Route path="/panel/admin" element={<AdminCenterPage />} />
              <Route path="/panel/flota" element={<FleetCatalogPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </BrowserRouter>
  );
}
