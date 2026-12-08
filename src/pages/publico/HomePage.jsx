import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS, getHomePathForRole } from '../../utils/authValidation';

export function HomePage() {
  const { isAuthenticated, user, logout } = useAuth();
  const homePath = getHomePathForRole(user?.rol);

  return (
    <div className="min-h-svh bg-[#f4f5f0] text-[#172e2a]">
      <a href="#main-content" className="visually-hidden">
        Saltar al contenido principal
      </a>

      <header className="border-b border-[#e3e7df] bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/">
            <BrandLogo dark={false} />
          </Link>

          <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link
                  to={homePath}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245d4f]"
                >
                  Ir a mi espacio ({ROLE_LABELS[user?.rol] || user?.rol})
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
                >
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
                >
                  Iniciar sesión
                </Link>
                <Link
                  to="/registro"
                  className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#245d4f]"
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="via-page-enter mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <section className="relative overflow-hidden rounded-[22px] bg-[#193b32] px-7 py-12 text-white sm:px-10 sm:py-14">
          <div className="relative z-10 max-w-xl">
            <p className="mb-3 text-[10px] font-extrabold tracking-[2px] text-[#bdd2ad] uppercase">
              Portal Trans-Inter · Movilidad inteligente
            </p>
            <h1 className="text-3xl leading-tight font-bold tracking-[-1.2px] sm:text-5xl">
              Todo tu viaje intermunicipal, bajo control.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#bbd0c0] sm:text-base">
              Consulta horarios, reserva sillas y administra tus tiquetes desde una plataforma unificada y segura.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              {isAuthenticated ? (
                <>
                  <Link
                    to={homePath}
                    className="inline-flex min-h-[48px] items-center rounded-[10px] bg-[#b8df79] px-5 py-3 text-xs font-extrabold text-[#18382d] transition hover:bg-[#d5edb7]"
                  >
                    Abrir {user?.rol === 'pasajero' ? 'mi cuenta' : 'panel operativo'} →
                  </Link>
                  <Link
                    to="/cuenta/cambiar-password"
                    className="inline-flex min-h-[48px] items-center rounded-[10px] border border-[#3c5a50] bg-[#112e29]/80 px-5 py-3 text-xs font-bold text-white transition hover:bg-[#24473e]"
                  >
                    Seguridad y contraseña
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex min-h-[48px] items-center rounded-[10px] bg-[#b8df79] px-5 py-3 text-xs font-extrabold text-[#18382d] transition hover:bg-[#d5edb7]"
                  >
                    Iniciar sesión →
                  </Link>
                  <Link
                    to="/registro"
                    className="inline-flex min-h-[48px] items-center rounded-[10px] border border-[#3c5a50] bg-[#112e29]/80 px-5 py-3 text-xs font-bold text-white transition hover:bg-[#24473e]"
                  >
                    Registrarme como pasajero
                  </Link>
                </>
              )}
            </div>
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-90 md:block"
            aria-hidden="true"
          >
            <svg viewBox="0 0 550 240" fill="none" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
              <path d="M-10 225C110 30 235 270 390 85S550 120 590 0" stroke="#537a5b" strokeWidth="63" />
              <path
                d="M-10 225C110 30 235 270 390 85S550 120 590 0"
                stroke="#adc291"
                strokeWidth="2"
                strokeDasharray="10 12"
                className="via-hero-road"
              />
              <circle cx="390" cy="85" r="90" stroke="#739367" strokeWidth="1" />
              <circle cx="390" cy="85" r="120" stroke="#739367" strokeWidth="1" />
              <g className="via-hero-coach" transform="translate(276 79) rotate(-25)">
                <rect width="130" height="58" rx="14" fill="#d9efae" />
                <rect x="9" y="8" width="26" height="42" rx="5" fill="#274d3b" />
                <rect x="42" y="8" width="66" height="17" rx="4" fill="#86a974" />
                <rect x="42" y="33" width="66" height="17" rx="4" fill="#86a974" />
                <path d="M119 15v29" stroke="#426847" strokeWidth="4" />
              </g>
            </svg>
          </div>
        </section>

        <section aria-labelledby="portal-modules-heading" className="mt-7 grid gap-4 md:grid-cols-3">
          <h2 id="portal-modules-heading" className="visually-hidden">
            Módulos disponibles
          </h2>
          <article className="rounded-[18px] border border-[#e3e7df] bg-white p-5">
            <p className="text-[10px] font-extrabold tracking-[1.6px] text-[#72817a] uppercase">
              Acceso seguro
            </p>
            <h3 className="mt-2 text-lg font-bold text-[#172e2a]">Cuentas y sesiones</h3>
            <p className="mt-2 text-sm text-[#72817a]">
              Registro validado, inicio de sesión protegido y renovación de contraseña desde cuenta autenticada.
            </p>
          </article>

          <article className="rounded-[18px] border border-[#e3e7df] bg-white p-5">
            <p className="text-[10px] font-extrabold tracking-[1.6px] text-[#72817a] uppercase">
              Viajeros
            </p>
            <h3 className="mt-2 text-lg font-bold text-[#172e2a]">Búsqueda y tiquetes</h3>
            <p className="mt-2 text-sm text-[#72817a]">
              Próximamente enlazado con consulta pública de viajes, reserva temporal de sillas y pagos en línea.
            </p>
          </article>

          <article className="rounded-[18px] border border-[#e3e7df] bg-white p-5">
            <p className="text-[10px] font-extrabold tracking-[1.6px] text-[#72817a] uppercase">
              Roles operativos
            </p>
            <h3 className="mt-2 text-lg font-bold text-[#172e2a]">Operación y administración</h3>
            <p className="mt-2 text-sm text-[#72817a]">
              Guardas de ruta diferenciadas para pasajero, operador y administrador con verificación contra la API.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}
