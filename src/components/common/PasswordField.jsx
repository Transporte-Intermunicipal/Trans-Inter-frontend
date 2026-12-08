import { useId, useState } from 'react';

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  autoComplete = 'current-password',
  enterKeyHint = 'done',
  required = true,
  minLength,
  hint,
  error,
  inputRef,
  showRulesList = false,
  rulesStatus = null,
}) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const fieldId = id || `password-${generatedId}`;
  const hintId = `${fieldId}-hint`;
  const rulesId = `${fieldId}-rules`;
  const warningId = `${fieldId}-toggle-warning`;
  const errorId = `${fieldId}-error`;

  const describedBy = [];
  if (hint) describedBy.push(hintId);
  if (showRulesList) describedBy.push(rulesId);
  if (error) describedBy.push(errorId);

  return (
    <div className="grid gap-1.5">
      <label htmlFor={fieldId} className="text-xs font-bold text-[#53675d]">
        {label} {required ? <span aria-hidden="true" className="text-[#a64740]">*</span> : null}
      </label>

      {hint ? (
        <p id={hintId} className="text-xs text-[#72817a]">
          {hint}
        </p>
      ) : null}

      {showRulesList && rulesStatus ? (
        <ul
          id={rulesId}
          className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-[#e3e7df] bg-[#fafbf8] px-3 py-2 text-xs text-[#53675d]"
        >
          <li className={rulesStatus.minLength ? 'font-semibold text-[#426b3a]' : ''}>
            {rulesStatus.minLength ? '✓' : '•'} Mínimo 8 caracteres
          </li>
          <li className={rulesStatus.uppercase ? 'font-semibold text-[#426b3a]' : ''}>
            {rulesStatus.uppercase ? '✓' : '•'} Una mayúscula
          </li>
          <li className={rulesStatus.lowercase ? 'font-semibold text-[#426b3a]' : ''}>
            {rulesStatus.lowercase ? '✓' : '•'} Una minúscula
          </li>
          <li className={rulesStatus.number ? 'font-semibold text-[#426b3a]' : ''}>
            {rulesStatus.number ? '✓' : '•'} Un número
          </li>
        </ul>
      ) : null}

      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={fieldId}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          enterKeyHint={enterKeyHint}
          required={required}
          minLength={minLength}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy.length > 0 ? describedBy.join(' ') : undefined}
          className="via-input pr-12"
        />

        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-describedby={warningId}
          className="absolute right-1.5 grid h-10 w-10 place-items-center rounded-lg text-[#53675d] transition hover:bg-[#edf2e7] hover:text-[#172e2a]"
        >
          {visible ? (
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3l18 18" />
              <path d="M10.58 10.58a2 2 0 102.83 2.83" />
              <path d="M9.88 5.09A9.77 9.77 0 0112 5c5 0 9.27 3.11 11 7a11.83 11.83 0 01-4.13 5.1" />
              <path d="M6.61 6.61A11.86 11.86 0 001 12c1.73 3.89 6 7 11 7 1.61 0 3.14-.33 4.52-.91" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
        <span id={warningId} className="visually-hidden">
          Advertencia: esta opción muestra la contraseña en pantalla.
        </span>
      </div>

      {error ? (
        <p id={errorId} className="text-xs font-medium text-[#a64740]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
