import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ForbiddenPage } from '../pages/publico/ForbiddenPage';

export function RoleRoute({ allowedRoles = [] }) {
  const { isAuthenticated, isHydrating, token, user } = useAuth();
  const location = useLocation();

  if (isHydrating || (token && !isAuthenticated)) {
    return (
      <div className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6 text-sm text-[#72817a]">
        Verificando permisos…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.rol)) {
    return <ForbiddenPage requiredRoles={allowedRoles} />;
  }

  return <Outlet />;
}
