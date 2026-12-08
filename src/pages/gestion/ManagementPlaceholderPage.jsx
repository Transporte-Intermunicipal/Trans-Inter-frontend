import { Link } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/authValidation';

export function ManagementPlaceholderPage({ adminOnly = false }) {
  const { user } = useAuth();
  const title = adminOnly ? 'Administración del sistema' : 'Panel operativo';

  return (
    <AppShell sectionTitle={title}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
            Plataforma VÍA / {title}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.8px] text-[#172e2a]">{title}</h1>
          <p className="mt-1.5 text-sm text-[#72817a]">
            Acceso autorizado para el rol{' '}
            <strong>{ROLE_LABELS[user?.rol] || user?.rol}</strong>.
          </p>
        </div>

        <Link
          to="/cuenta"
          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
        >
          Ver mi perfil
        </Link>
      </div>

      <section className="rounded-[22px] bg-[#193b32] p-7 text-white">
        <p className="text-[10px] font-extrabold tracking-[2px] text-[#bdd2ad] uppercase">
          Control por rol habilitado
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.5px]">
          {adminOnly
            ? 'Vista exclusiva de administrador'
            : 'Espacio compartido de operador y administrador'}
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#bbd0c0]">
          {adminOnly
            ? 'Aquí se montarán los módulos de flota, rutas, usuarios, parámetros, política de reembolso y reportes ejecutivos.'
            : 'Aquí se montarán el tablero operativo de viajes y el control de abordaje QR.'}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {!adminOnly ? (
            <Link
              to="/panel/admin"
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#b8df79] px-4 py-2.5 text-xs font-extrabold text-[#18382d] transition hover:bg-[#d5edb7]"
            >
              Probar acceso a Administración →
            </Link>
          ) : null}
          <Link
            to="/cuenta/cambiar-password"
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#3c5a50] bg-[#112e29] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#24473e]"
          >
            Cambiar contraseña
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
