import { useEffect, useRef, useState } from 'react';

let lastLiveMessage = '';

function fallbackCopyText(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

export function CopyButton({ value, label = 'Copiar código', className = '' }) {
  const [status, setStatus] = useState('idle');
  const [liveText, setLiveText] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    const clean = String(value ?? '').trim();
    if (!clean) return;

    let ok = true;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
      } else if (!fallbackCopyText(clean)) {
        ok = false;
      }
    } catch {
      ok = fallbackCopyText(clean);
    }

    if (timerRef.current) clearTimeout(timerRef.current);

    let msg = ok ? 'Copiado' : 'No se pudo copiar';
    if (msg === lastLiveMessage) msg += '\u00A0';
    lastLiveMessage = msg;

    setStatus(ok ? 'copied' : 'failed');
    setLiveText('');
    requestAnimationFrame(() => setLiveText(msg));

    timerRef.current = setTimeout(() => {
      setStatus('idle');
      setLiveText('');
    }, 1800);
  }

  return (
    <span className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={label}
        data-copied={status === 'copied' ? '' : undefined}
        data-failed={status === 'failed' ? '' : undefined}
        className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-lg border border-[#dce3d9] bg-white px-2 py-1 text-[11px] font-semibold text-[#53675d] transition hover:border-[#143c35] hover:text-[#143c35]"
      >
        {status === 'copied' ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-3.5 w-3.5 text-[#426b3a]"
          >
            <path
              fillRule="evenodd"
              d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42 0l-3.75-3.78a1 1 0 1 1 1.42-1.408l3.04 3.066 6.54-6.586a1 1 0 0 1 1.414-.006Z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-3.5 w-3.5"
          >
            <rect x="7" y="7" width="9" height="9" rx="2" />
            <path d="M4 13V5a2 2 0 0 1 2-2h8" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <span
        role="status"
        className={`pointer-events-none text-[11px] font-semibold transition-opacity duration-150 ${
          status === 'idle'
            ? 'opacity-0'
            : status === 'copied'
              ? 'text-[#426b3a] opacity-100'
              : 'text-[#a64740] opacity-100'
        }`}
      >
        {liveText}
      </span>
    </span>
  );
}
