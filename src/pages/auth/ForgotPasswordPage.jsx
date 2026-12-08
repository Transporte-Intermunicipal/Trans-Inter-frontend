import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { AuthSplitLayout } from '../../components/layout/AuthSplitLayout';
import { useAuth } from '../../hooks/useAuth';
import { isValidEmail, normalizeEmail } from '../../utils/authValidation';

const GENERIC_FORGOT_MESSAGE =
  'Si el correo está registrado y activo, recibirás instrucciones para recuperar tu contraseña.';

export function ForgotPasswordPage() {
  const { forgotPassword, loading, clearError } = useAuth();

  const [correo, setCorreo] = useState('');
  const [touched, setTouched] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');
  const [serverError, setServerError] = useState('');
  const correoRef = useRef(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const validate = (raw) => {
    const clean = normalizeEmail(raw);
    if (!clean) return 'Ingresa tu correo electrónico.';
    if (!isValidEmail(clean)) return 'Ingresa un correo electrónico válido.';
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setSubmittedMessage('');

    const cleanCorreo = normalizeEmail(correo);
    setCorreo(cleanCorreo);
    setTouched(true);

    const error = validate(cleanCorreo);
    setFieldError(error);
    if (error) {
      correoRef.current?.focus();
      return;
    }

    try {
      await forgotPassword(cleanCorreo);
      setSubmittedMessage(GENERIC_FORGOT_MESSAGE);
    } catch (err) {
      if (err?.status === 429 || err?.status === 0 || err?.status >= 500) {
        setServerError(err?.detail || 'No fue posible procesar la solicitud en este momento.');
      } else {
        setSubmittedMessage(GENERIC_FORGOT_MESSAGE);
      }
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="Recuperación de acceso"
      title="Recupera tu contraseña"
      subtitle="Ingresa el correo asociado a tu cuenta para solicitar un enlace de un solo uso."
      backTo="/login"
      backLabel="← Volver a iniciar sesión"
    >
      {submittedMessage ? <FormAlert variant="success">{submittedMessage}</FormAlert> : null}
      {serverError ? <FormAlert variant="error">{serverError}</FormAlert> : null}

      <form onSubmit={handleSubmit} method="POST" noValidate className="grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="forgot-correo" className="text-xs font-bold text-[#53675d]">
            Correo electrónico <span aria-hidden="true" className="text-[#a64740]">*</span>
          </label>
          <input
            ref={correoRef}
            id="forgot-correo"
            name="correo"
            type="email"
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (touched) setFieldError('');
            }}
            onBlur={(e) => {
              setTouched(true);
              setFieldError(validate(e.target.value));
            }}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            required
            aria-invalid={fieldError ? 'true' : 'false'}
            aria-describedby={fieldError ? 'forgot-correo-error' : undefined}
            className="via-input"
          />
          {fieldError ? (
            <p id="forgot-correo-error" className="text-xs font-medium text-[#a64740]">
              {fieldError}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Enviando solicitud…' : 'Enviar enlace de recuperación'}
        </button>
      </form>

      <p className="text-center text-xs text-[#72817a]">
        ¿Ya recordaste tu contraseña?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#143c35] underline underline-offset-4 hover:text-[#245d4f]"
        >
          Volver a iniciar sesión
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
