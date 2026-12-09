export function HeroRoadSvg({ className = '' }) {
  return (
    <svg
      viewBox="0 0 550 240"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={className}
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

      {/* El grupo interno centra el autobús (130x58) en (0,0) para seguir la trayectoria curva vía offset-path */}
      <g className="via-hero-coach">
        <g transform="translate(-65 -29)">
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
      </g>

      <circle cx="130" cy="136" r="8" fill="#d9efae" />
      <circle cx="130" cy="136" r="15" stroke="#d9efae" opacity="0.5" />
    </svg>
  );
}
