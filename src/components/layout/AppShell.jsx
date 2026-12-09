import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/authValidation';
import { BrandLogo } from '../common/BrandLogo';
import { SidebarIcon } from './SidebarIcons';

const SIDEBAR_COLLAPSE_KEY = 'via_sidebar_collapsed';

function readInitialSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true';
  } catch {
    return false;
  }
}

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
  const [collapsed, setCollapsed] = useState(readInitialSidebarCollapsed);

  const rol = user?.rol || 'pasajero';
  const isStaff = rol === 'administrador' || rol === 'operador';
  const isAdmin = rol === 'administrador';

  const navItems = [
    ...(isStaff
      ? [
          { to: '/panel', label: 'Centro de operaciones', end: true, icon: 'panel' },
          { to: '/panel/abordaje', label: 'Abordaje y despacho', end: true, icon: 'abordaje' },
          { to: '/panel/radar', label: 'Radar de flota', end: true, icon: 'radar' },
        ]
      : []),
    ...(isAdmin
      ? [
          { to: '/panel/flota', label: 'Flota y rutas', end: true, icon: 'flota' },
          { to: '/panel/admin', label: 'Finanzas y control', end: false, icon: 'finanzas' },
        ]
      : []),
    {
      to: '/viajes',
      label: 'Explorar viajes',
      end: false,
      state: { fromSidebar: true },
      icon: 'explorar',
    },
    { to: '/reservas/activa', label: 'Reserva activa', end: false, icon: 'reserva' },
    { to: '/mis-compras', label: 'Mis compras', end: true, icon: 'compras' },
    { to: '/mis-tiquetes', label: 'Mis tiquetes', end: true, icon: 'tiquetes' },
    { to: '/cuenta', label: 'Mi cuenta', end: true, icon: 'cuenta' },
    {
      to: '/cuenta/cambiar-password',
      label: 'Cambiar contraseña',
      end: true,
      icon: 'password',
    },
  ];

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      } catch {
        // Ignora errores de almacenamiento en navegadores restringidos
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div
      className={`min-h-svh bg-[#f4f5f0] text-[#172e2a] lg:grid lg:transition-[grid-template-columns] lg:duration-200 motion-reduce:transition-none ${
        collapsed ? 'lg:grid-cols-[78px_1fr]' : 'lg:grid-cols-[248px_1fr]'
      }`}
    >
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
        id="app-sidebar"
        className={`fixed inset-y-0 left-0 z-30 flex w-[248px] flex-col gap-4 overflow-x-hidden overflow-y-auto bg-[#112e29] py-5 text-[#e8f1e7] transition-[transform,width,padding] duration-200 motion-reduce:transition-none lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 ${
          collapsed ? 'px-4 lg:w-[78px] lg:px-2.5' : 'px-4 lg:w-[248px]'
        } ${drawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
      >
        <div className={`shrink-0 ${collapsed ? 'px-2 lg:px-0' : 'px-2'}`}>
          <Link
            to="/"
            onClick={() => setDrawerOpen(false)}
            aria-label="VÍA · Trans-Inter — Inicio"
            title={collapsed ? 'VÍA · Trans-Inter' : undefined}
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b8df79]"
          >
            <BrandLogo dark compact={collapsed} />
          </Link>
        </div>

        <nav aria-label="Navegación principal" className="grid shrink-0 gap-1">
          <p
            className={`px-3 py-1 text-[10px] font-bold tracking-[1.7px] text-[#91aa9e] uppercase ${
              collapsed ? 'lg:sr-only' : ''
            }`}
          >
            {isStaff ? 'Operación' : 'Mi cuenta'}
          </p>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              state={item.state}
              end={item.end}
              title={collapsed ? item.label : undefined}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[40px] items-center gap-3 rounded-[10px] px-3.5 py-2 text-[13px] transition ${
                  collapsed ? 'lg:justify-center lg:gap-0 lg:px-0' : ''
                } ${
                  isActive
                    ? 'bg-[#d6edbb] font-bold text-[#16372d]'
                    : 'text-[#c1d3c8] hover:translate-x-0.5 hover:bg-[#24473e]'
                }`
              }
            >
              <SidebarIcon name={item.icon} />
              <span className={collapsed ? 'lg:sr-only' : 'truncate'}>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto grid shrink-0 gap-2.5 pt-2">
          <div
            title={collapsed ? `Sesión activa · Rol: ${ROLE_LABELS[rol] || rol}` : undefined}
            className={`rounded-[13px] border border-[#3c5a50] text-xs text-[#a9c0b4] ${
              collapsed ? 'p-3.5 lg:flex lg:justify-center lg:p-2.5' : 'p-3.5'
            }`}
          >
            <p
              className={`flex items-center gap-2 font-semibold text-[#e2eddb] ${
                collapsed ? 'mb-1 lg:mb-0' : 'mb-1'
              }`}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#b8df79] shadow-[0_0_0_4px_rgba(184,223,121,0.16)]"
                aria-hidden="true"
              />
              <span className={collapsed ? 'lg:sr-only' : ''}>Sesión activa</span>
            </p>
            <span className={collapsed ? 'lg:sr-only' : ''}>
              Rol: {ROLE_LABELS[rol] || rol}
            </span>
          </div>

          <div className="grid gap-1.5">
            <Link
              to="/"
              title={collapsed ? 'Portal público' : undefined}
              onClick={() => setDrawerOpen(false)}
              className={`flex min-h-[44px] items-center gap-3 rounded-[10px] px-3.5 py-2 text-[13px] text-[#c1d3c8] transition hover:bg-[#24473e] ${
                collapsed ? 'lg:justify-center lg:gap-0 lg:px-0' : ''
              }`}
            >
              <SidebarIcon name="portal" />
              <span className={collapsed ? 'lg:sr-only' : ''}>Portal público</span>
            </Link>
            <button
              type="button"
              title={collapsed ? 'Cerrar sesión' : undefined}
              onClick={handleLogout}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3.5 py-2 text-left text-[13px] font-medium text-[#e8f1e7] transition hover:bg-[#24473e] ${
                collapsed ? 'lg:justify-center lg:gap-0 lg:px-0' : ''
              }`}
            >
              <SidebarIcon name="logout" />
              <span className={collapsed ? 'lg:sr-only' : ''}>Cerrar sesión</span>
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
              aria-controls="app-sidebar"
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
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-controls="app-sidebar"
              aria-label={collapsed ? 'Expandir barra lateral' : 'Ocultar barra lateral'}
              title={collapsed ? 'Expandir barra lateral' : 'Ocultar barra lateral (solo iconos)'}
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[#e3e7df] bg-white text-[#172e2a] transition hover:bg-[#edf2e7] lg:grid"
            >
              <SidebarIcon name={collapsed ? 'sidebarExpand' : 'sidebarCollapse'} />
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
