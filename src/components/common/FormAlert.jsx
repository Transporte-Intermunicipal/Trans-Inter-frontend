const VARIANT_STYLES = {
  error: {
    container: 'border-[#e7c4be] bg-[#f8e6e2] text-[#8d332c]',
    label: 'Error',
  },
  warning: {
    container: 'border-[#edd4ae] bg-[#fff0d9] text-[#7c501c]',
    label: 'Aviso',
  },
  success: {
    container: 'border-[#c6dfae] bg-[#e4f0d8] text-[#355a2e]',
    label: 'Confirmación',
  },
  info: {
    container: 'border-[#dce7d4] bg-[#f0f5e9] text-[#3f5f37]',
    label: 'Información',
  },
};

export function FormAlert({ variant = 'info', title, children, id }) {
  if (!children && !title) return null;

  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
  const isUrgent = variant === 'error';

  return (
    <div
      id={id}
      role={isUrgent ? 'alert' : 'status'}
      aria-live={isUrgent ? 'assertive' : 'polite'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${style.container}`}
    >
      <span className="mt-0.5 shrink-0 font-bold" role="img" aria-label={style.label}>
        {variant === 'error' ? (
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
              clipRule="evenodd"
            />
          </svg>
        ) : variant === 'success' ? (
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? 'mt-0.5' : ''}>{children}</div> : null}
      </div>
    </div>
  );
}
