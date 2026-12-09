import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS } from '../../utils/authValidation';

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
          <span
            className={
              dark
                ? 'flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30'
                : 'flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white'
            }
          >
            V
          </span>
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
          {currentPath === '/' && (
            <>
              <a
                href="#via-routes"
                className="text-emerald-100/80 transition hover:text-white"
              >
                Rutas y mapa
              </a>
              <a
                href="#via-story"
                className="text-emerald-100/80 transition hover:text-white"
              >
                Experiencia
              </a>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {isAuthenticated ? (
            <>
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
                className={
                  dark
                    ? 'rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-950 shadow-sm transition hover:bg-sand-100'
                    : 'rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-900'
                }
              >
                Mi cuenta
                <span className="sr-only"> ({ROLE_LABELS[user?.rol] || user?.rol})</span>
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
