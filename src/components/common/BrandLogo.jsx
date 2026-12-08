export function BrandLogo({ dark = true, subtitle = 'MOVILIDAD INTELIGENTE' }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <span
        className="grid h-10 w-10 shrink-0 -rotate-6 place-items-center rounded-xl bg-[#b8df79] text-[#12332d] shadow-sm"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 5l8 15L20 5M6 10h8" />
        </svg>
      </span>
      <div className="leading-none">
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
