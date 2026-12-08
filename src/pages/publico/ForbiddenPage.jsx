import { Link } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS, getHomePathForRole } from '../../utils/authValidation';

export function ForbiddenPage({ requiredRoles = [] }) {
  const { user, isAuthenticated } = useAuth();
  const fallbackPath = isAuthenticated ? getHomePathForRole(user?.rol) : '/login';

  const content = (
    <div className="mx-auto max-w-lg rounded-[18px] border border-[#e7c4be] bg-white p-7 text-center">
      <span className="inline-flex rounded-md bg-[#f8e6e2] px-2.5 py-1 text-xs font-bold text-[#a64740]">
        HTTP 403 · Acceso denegado
      </span>
      <h1 className="mt-3 text-2xl font-bold tracking-[-0.5px] text-[#172e2a]">
        No tienes permisos para ver esta sección
      </h1>
      <p className="mt-2 text-sm text-[#72817a]">
        Tu rol actual es <strong>{ROLE_LABELS[user?.rol] || user?.rol || 'invitado'}</strong>.
        {requiredRoles.length > 0
          ? ` Esta ruta requiere rol ${requiredRoles.map((r) => ROLE_LABELS[r] || r).join(' o ')}.`
          : ''}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to={fallbackPath}
          className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#245d4f]"
        >
          Volver a mi espacio
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-5 py-2.5 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
        >
          Ir al inicio
        </Link>
      </div>
    </div>
  );

  if (isAuthenticated) {
    return <AppShell sectionTitle="Acceso restringido">{content}</AppShell>;
  }

  return (
    <main className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6">
      {content}
    </main>
  );
}
