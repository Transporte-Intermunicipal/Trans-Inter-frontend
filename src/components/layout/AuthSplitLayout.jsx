import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

function HeroArt() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 top-[42%] hidden opacity-25 sm:block lg:inset-x-0 lg:top-[22%] lg:h-[62%] lg:opacity-35"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 550 240"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <path
          d="M-10 225C110 30 235 270 390 85S550 120 590 0"
          stroke="#537a5b"
          strokeWidth="63"
        />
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
          <rect x="21" y="-4" width="24" height="7" rx="3" fill="#152d28" />
          <rect x="90" y="-4" width="24" height="7" rx="3" fill="#152d28" />
          <rect x="21" y="55" width="24" height="7" rx="3" fill="#152d28" />
          <rect x="90" y="55" width="24" height="7" rx="3" fill="#152d28" />
        </g>
        <circle cx="130" cy="136" r="8" fill="#d9efae" />
        <circle cx="130" cy="136" r="15" stroke="#d9efae" opacity="0.5" />
      </svg>
    </div>
  );
}

export function AuthSplitLayout({
  eyebrow,
  title,
  subtitle,
  children,
  wide = false,
  backTo = '/',
  backLabel = '← Volver al portal',
}) {
  return (
    <div className="grid min-h-svh grid-cols-1 bg-[#f4f5f0] lg:grid-cols-2">
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#173c32] px-7 py-8 text-white lg:min-h-svh lg:px-[6vw] lg:py-[5vw]">
        <BrandLogo dark />
        <HeroArt />

        <div className="relative z-10 my-8 lg:my-0">
          <p className="mb-3 text-[10px] font-extrabold tracking-[2px] text-[#c6dfac] uppercase">
            Tu destino empieza aquí
          </p>
          <p className="text-[40px] leading-[0.98] font-bold tracking-[-2px] lg:text-[68px] lg:tracking-[-3.5px]">
            El camino
            <br />
            nos conecta.
          </p>
          <p className="mt-5 hidden max-w-[340px] text-sm leading-relaxed text-[#c2d2c2] lg:block">
            Una plataforma, cada viaje bajo control. Operación, reservas y movilidad en una experiencia integrada.
          </p>
        </div>

        <small className="relative z-10 text-xs text-[#bdcdbd]">
          VÍA · Trans-Inter © 2026 · Transporte intermunicipal
        </small>
      </aside>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex items-center justify-center px-5 py-8 sm:px-8 lg:py-12"
      >
        <div className={`via-page-enter grid w-full gap-5 ${wide ? 'max-w-[500px]' : 'max-w-[400px]'}`}>
          <div className="flex items-center justify-between gap-3">
            <Link
              to={backTo}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
            >
              {backLabel}
            </Link>
          </div>

          <div>
            <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
              {eyebrow}
            </p>
            <h1 className="mt-1.5 text-[30px] leading-tight font-bold tracking-[-0.8px] text-[#172e2a]">
              {title}
            </h1>
            {subtitle ? <p className="mt-1.5 text-sm text-[#72817a]">{subtitle}</p> : null}
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}
