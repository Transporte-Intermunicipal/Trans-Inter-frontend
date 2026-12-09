import logoImg from '../../assets/img/logo.png';

export function BrandLogo({ dark = true, subtitle = 'MOVILIDAD INTELIGENTE', compact = false }) {
  return (
    <div className={`flex items-center select-none ${compact ? 'gap-3 lg:justify-center lg:gap-0' : 'gap-3'}`}>
      <img
        src={logoImg}
        alt=""
        width="44"
        height="44"
        decoding="async"
        fetchPriority="high"
        aria-hidden="true"
        className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-white/15 shadow-sm"
      />
      <div className={`leading-none ${compact ? 'lg:sr-only' : ''}`}>
        <span
          className={`block text-[26px] font-black tracking-[-1.4px] ${
            dark ? 'text-white' : 'text-[#172e2a]'
          }`}
        >
          VÍA <span className="text-sm font-semibold tracking-normal opacity-80">· Trans-Inter</span>
        </span>
        <small
          className={`mt-1 block text-[10px] font-semibold tracking-[1.4px] uppercase ${
            dark ? 'text-[#a9c0b4]' : 'text-[#72817a]'
          }`}
        >
          {subtitle}
        </small>
      </div>
    </div>
  );
}
