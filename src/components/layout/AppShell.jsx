import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/authValidation';
import { BrandLogo } from '../common/BrandLogo';

function getInitials(nombre) {
  return String(nombre || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function AppShell({ sectionTitle, title, subtitle, children }) {
  const displayTitle = sectionTitle ?? title ?? 'Mi cuenta';
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const rol = user?.rol || 'pasajero';
  const isStaff = rol === 'administrador' || rol === 'operador';
  const isAdmin = rol === 'administrador';

  const navItems = [
    ...(isStaff
      ? [
          { to: '/panel', label: 'Centro de operaciones', end: true },
          { to: '/panel/abordaje', label: 'Abordaje y despacho', end: true },
          { to: '/panel/radar', label: 'Radar de flota', end: true },
        ]
      : []),
    ...(isAdmin
      ? [
          { to: '/panel/flota', label: 'Flota y rutas', end: true },
          { to: '/panel/admin', label: 'Finanzas y control', end: false },
        ]
      : []),
    { to: '/viajes', label: 'Explorar viajes', end: false, state: { fromSidebar: true } },
    { to: '/reservas/activa', label: 'Reserva activa', end: false },
    { to: '/mis-compras', label: 'Mis compras', end: true },
    { to: '/mis-tiquetes', label: 'Mis tiquetes', end: true },
    { to: '/cuenta', label: 'Mi cuenta', end: true },
    { to: '/cuenta/cambiar-password', label: 'Cambiar contraseña', end: true },
  ];

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-svh bg-[#f4f5f0] text-[#172e2a] lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main-content" className="visually-hidden">
        Saltar al contenido principal
      </a>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-20 bg-[#142c27]/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[248px] flex-col gap-4 overflow-y-auto bg-[#112e29] px-4 py-5 text-[#e8f1e7] transition-transform lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="shrink-0 px-2">
          <Link to="/" onClick={() => setDrawerOpen(false)}>
            <BrandLogo dark />
          </Link>
        </div>

        <nav aria-label="Navegación principal" className="grid shrink-0 gap-1">
          <p className="px-3 py-1 text-[10px] font-bold tracking-[1.7px] text-[#91aa9e] uppercase">
            {isStaff ? 'Operación' : 'Mi cuenta'}
          </p>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              state={item.state}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[38px] items-center rounded-[10px] px-3.5 py-2 text-[13px] transition ${
                  isActive
                    ? 'bg-[#d6edbb] font-bold text-[#16372d]'
                    : 'text-[#c1d3c8] hover:translate-x-0.5 hover:bg-[#24473e]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto grid shrink-0 gap-2.5 pt-2">
          <div className="rounded-[13px] border border-[#3c5a50] p-3.5 text-xs text-[#a9c0b4]">
            <p className="mb-1 flex items-center gap-2 font-semibold text-[#e2eddb]">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[#b8df79] shadow-[0_0_0_4px_rgba(184,223,121,0.16)]"
                aria-hidden="true"
              />
              Sesión activa
            </p>
            Rol: {ROLE_LABELS[rol] || rol}
          </div>

          <div className="grid gap-1.5">
            <Link
              to="/"
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-[44px] items-center rounded-[10px] px-3.5 py-2 text-[13px] text-[#c1d3c8] transition hover:bg-[#24473e]"
            >
              Portal público
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[44px] w-full items-center rounded-[10px] px-3.5 py-2 text-left text-[13px] font-medium text-[#e8f1e7] transition hover:bg-[#24473e]"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 px-4 pb-10 sm:px-7 lg:px-9">
        <header className="mb-7 flex h-16 items-center justify-between border-b border-[#e3e7df] lg:h-[78px]">
          <div className="flex items-center gap-3 text-xs text-[#72817a]">
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-expanded={drawerOpen}
              aria-label="Abrir menú lateral"
              className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#e3e7df] bg-white text-[#172e2a] lg:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
              </svg>
            </button>
            <span>Espacio de {isStaff ? 'operaciones' : 'viajero'}</span>
            <span aria-hidden="true">/</span>
            <strong className="font-semibold text-[#172e2a]">{displayTitle}</strong>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#d9e5d4] text-xs font-extrabold text-[#143c35]">
              {getInitials(user?.nombre)}
            </div>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-bold text-[#172e2a]">{user?.nombre}</p>
              <p className="text-[11px] text-[#72817a] uppercase">
                {ROLE_LABELS[rol] || rol}
              </p>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="via-page-enter">
          {subtitle ? <p className="mb-5 text-sm text-[#72817a]">{subtitle}</p> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
