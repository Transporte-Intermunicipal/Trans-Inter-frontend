import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { HeroRoadSvg } from '../common/HeroRoadSvg';

function HeroArt() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 top-[42%] hidden opacity-25 sm:block lg:inset-x-0 lg:top-[22%] lg:h-[62%] lg:opacity-35"
      aria-hidden="true"
    >
      <HeroRoadSvg className="h-full w-full" />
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
