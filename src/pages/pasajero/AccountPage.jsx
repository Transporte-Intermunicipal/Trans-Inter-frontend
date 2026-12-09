import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/authValidation';

export function AccountPage() {
  const navigate = useNavigate();
  const { user, logoutAll, loading } = useAuth();
  const [actionError, setActionError] = useState('');
  const [revokingAll, setRevokingAll] = useState(false);

  const handleLogoutAll = async () => {
    setActionError('');
    setRevokingAll(true);
    try {
      await logoutAll();
      navigate('/login', { replace: true });
    } catch (err) {
      setActionError(err?.detail || 'No fue posible cerrar las demás sesiones.');
      setRevokingAll(false);
    }
  };

  return (
    <AppShell sectionTitle="Mi cuenta">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
            Plataforma VÍA / Perfil autenticado
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.8px] text-[#172e2a]">
            Hola, {user?.nombre}
          </h1>
          <p className="mt-1.5 text-sm text-[#72817a]">
            Consulta tu perfil y administra la seguridad de tu cuenta en VÍA.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/cuenta/cambiar-password"
            className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245d4f]"
          >
            Cambiar contraseña
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        {actionError ? <FormAlert variant="error">{actionError}</FormAlert> : null}

        <section className="rounded-[18px] border border-[#e3e7df] bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-[#172e2a]">Datos de cuenta</h2>
            <p className="text-xs text-[#72817a]">
              Por integridad de tus compras y tiquetes, estos datos registrados son de solo lectura.
            </p>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Nombre</dt>
              <dd className="mt-1 text-sm font-semibold text-[#172e2a]">{user?.nombre}</dd>
            </div>
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Correo</dt>
              <dd className="mt-1 text-sm font-semibold text-[#172e2a]">{user?.correo}</dd>
            </div>
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Documento</dt>
              <dd className="mt-1 text-sm font-semibold text-[#172e2a]">
                {user?.tipo_documento} {user?.numero_documento}
              </dd>
            </div>
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Teléfono</dt>
              <dd className="mt-1 text-sm font-semibold text-[#172e2a]">
                {user?.telefono || 'No registrado'}
              </dd>
            </div>
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Rol</dt>
              <dd className="mt-1">
                <span className="inline-flex rounded-md bg-[#e4f0d8] px-2.5 py-1 text-xs font-bold text-[#426b3a]">
                  {ROLE_LABELS[user?.rol] || user?.rol}
                </span>
              </dd>
            </div>
            <div className="rounded-xl border border-[#edf0e9] bg-[#fafbf8] p-4">
              <dt className="text-[11px] font-bold tracking-wide text-[#72817a] uppercase">Estado</dt>
              <dd className="mt-1">
                <span className="inline-flex rounded-md bg-[#e4f0d8] px-2.5 py-1 text-xs font-bold text-[#426b3a] uppercase">
                  {user?.estado}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[18px] border border-[#e3e7df] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#172e2a]">Seguridad y sesiones</h2>
              <p className="mt-1 text-xs text-[#72817a]">
                Cierra tu sesión actual y finaliza tus sesiones activas en otros dispositivos.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogoutAll}
              disabled={loading || revokingAll}
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#f2c8c5] bg-[#fff5f5] px-4 py-2 text-xs font-bold text-[#a64740] transition hover:bg-[#fce7e6] disabled:opacity-60"
            >
              {revokingAll ? 'Cerrando sesiones…' : 'Cerrar todas las sesiones'}
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
