import { Link } from 'react-router-dom';
import logoImg from '../../assets/img/logo_bar.png';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS } from '../../utils/authValidation';

function getInitials(nombre) {
  return String(nombre || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function PublicNavbar({ currentPath = '/', dark = true }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isStaff = user?.rol === 'administrador' || user?.rol === 'operador';

  return (
    <header
      className={
        dark
          ? 'sticky top-0 z-40 border-b border-emerald-900/60 bg-emerald-950/90 text-white backdrop-blur-md'
          : 'sticky top-0 z-40 border-b border-sand-200 bg-white/90 text-slate-900 backdrop-blur-md'
      }
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-sm font-bold tracking-wide"
        >
          <img
            src={logoImg}
            alt=""
            width="36"
            height="36"
            decoding="async"
            fetchPriority="high"
            aria-hidden="true"
            className={
              dark
                ? 'h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-emerald-400/35 shadow-xs'
                : 'h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-emerald-800/20 shadow-xs'
            }
          />
          <span className="font-serif text-lg tracking-tight">VÍA</span>
          <span
            className={
              dark
                ? 'hidden text-xs font-normal text-emerald-200/75 sm:inline'
                : 'hidden text-xs font-normal text-slate-500 sm:inline'
            }
          >
            Transporte Intermunicipal
          </span>
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-6 text-sm md:flex">
          <Link
            to="/"
            aria-current={currentPath === '/' ? 'page' : undefined}
            className={
              dark
                ? 'text-emerald-100/85 transition hover:text-white aria-[current=page]:font-semibold aria-[current=page]:text-white'
                : 'text-slate-600 transition hover:text-emerald-900 aria-[current=page]:font-semibold aria-[current=page]:text-emerald-900'
            }
          >
            Inicio
          </Link>
          <Link
            to="/viajes"
            aria-current={currentPath === '/viajes' ? 'page' : undefined}
            className={
              dark
                ? 'text-emerald-100/85 transition hover:text-white aria-[current=page]:font-semibold aria-[current=page]:text-white'
                : 'text-slate-600 transition hover:text-emerald-900 aria-[current=page]:font-semibold aria-[current=page]:text-emerald-900'
            }
          >
            Explorar viajes
          </Link>
          <Link
            to="/#via-routes"
            className={
              dark
                ? 'text-emerald-100/80 transition hover:text-white'
                : 'text-slate-600 transition hover:text-emerald-900'
            }
          >
            Rutas y mapa
          </Link>
          <Link
            to="/#via-story"
            className={
              dark
                ? 'text-emerald-100/80 transition hover:text-white'
                : 'text-slate-600 transition hover:text-emerald-900'
            }
          >
            Experiencia
          </Link>
        </nav>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {isAuthenticated ? (
            <>
              <Link
                to="/mis-tiquetes"
                className={
                  dark
                    ? 'hidden rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 sm:inline-block'
                    : 'hidden rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-sand-100 sm:inline-block'
                }
              >
                Mis tiquetes
              </Link>
              {isStaff && (
                <Link
                  to="/panel"
                  className={
                    dark
                      ? 'rounded-lg border border-emerald-400/35 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/20'
                      : 'rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100'
                  }
                >
                  Centro operativo
                </Link>
              )}
              <Link
                to="/cuenta"
                aria-label={`Mi cuenta: ${user?.nombre || 'Usuario'}`}
                className={
                  dark
                    ? 'inline-flex items-center gap-3 rounded-full py-1 pl-1 pr-2 transition hover:bg-white/10'
                    : 'inline-flex items-center gap-3 rounded-full py-1 pl-1 pr-2 transition hover:bg-sand-100'
                }
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#d9e5d4] text-xs font-extrabold text-[#143c35]">
                  {getInitials(user?.nombre)}
                </div>
                <div className="hidden text-right leading-tight sm:block">
                  <p className={dark ? 'text-xs font-bold text-white' : 'text-xs font-bold text-[#172e2a]'}>
                    {user?.nombre}
                  </p>
                  <p
                    className={
                      dark
                        ? 'text-[11px] font-medium tracking-wide text-emerald-200/80 uppercase'
                        : 'text-[11px] text-[#72817a] uppercase'
                    }
                  >
                    {ROLE_LABELS[user?.rol] || user?.rol || 'Usuario'}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={logout}
                className={dark
                  ? 'rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10'
                  : 'rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-sand-100'}
              >
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={
                  dark
                    ? 'rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10'
                    : 'rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-sand-100'
                }
              >
                Iniciar sesión
              </Link>
              <Link
                to="/registro"
                className={
                  dark
                    ? 'rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-emerald-950 shadow-sm transition hover:bg-emerald-300'
                    : 'rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-900'
                }
              >
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
