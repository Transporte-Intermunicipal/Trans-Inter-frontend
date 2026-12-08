import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getHomePathForRole } from '../utils/authValidation';

function SessionLoader() {
  return (
    <div className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6 text-center text-sm text-[#72817a]">
      <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-2xl border border-[#e3e7df] bg-white px-6 py-4 shadow-sm">
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#c5d3bf] border-t-[#143c35]"
          aria-hidden="true"
        />
        <span>Verificando sesión activa…</span>
      </div>
    </div>
  );
}

export function GuestRoute() {
  const { isAuthenticated, isHydrating, user } = useAuth();

  if (isHydrating) {
    return <SessionLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={getHomePathForRole(user?.rol)} replace />;
  }

  return <Outlet />;
}

export function ProtectedRoute() {
  const { isAuthenticated, isHydrating, token } = useAuth();
  const location = useLocation();

  if (isHydrating || (token && !isAuthenticated)) {
    return <SessionLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
