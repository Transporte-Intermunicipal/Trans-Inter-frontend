import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/authValidation';

export function AccountPage() {
  const { user, fetchMe, loading } = useAuth();
  const [refreshMsg, setRefreshMsg] = useState('');
  const [refreshError, setRefreshError] = useState('');

  const handleRefreshProfile = async () => {
    setRefreshMsg('');
    setRefreshError('');
    try {
      await fetchMe();
      setRefreshMsg('Perfil sincronizado con GET /api/v1/auth/me.');
    } catch (err) {
      setRefreshError(err?.detail || 'No se pudo consultar el perfil.');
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
            Información verificada desde <code className="rounded bg-[#edf2e7] px-1.5 py-0.5 text-xs">/api/v1/auth/me</code>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleRefreshProfile}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7] disabled:opacity-60"
          >
            {loading ? 'Consultando /me…' : 'Actualizar desde /me'}
          </button>
          <Link
            to="/cuenta/cambiar-password"
            className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245d4f]"
          >
            Cambiar contraseña
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        {refreshMsg ? <FormAlert variant="success">{refreshMsg}</FormAlert> : null}
        {refreshError ? <FormAlert variant="error">{refreshError}</FormAlert> : null}

        <section className="rounded-[18px] border border-[#e3e7df] bg-white p-6">
          <h2 className="text-lg font-bold text-[#172e2a]">Datos de cuenta</h2>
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
      </div>
    </AppShell>
  );
}
