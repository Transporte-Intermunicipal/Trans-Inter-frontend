import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { AuthSplitLayout } from '../../components/layout/AuthSplitLayout';
import { useAuth } from '../../hooks/useAuth';
import {
  extractResetTokenFromHash,
  isValidEmail,
  normalizeEmail,
} from '../../utils/authValidation';

// Evita doble consumo del token de un solo uso bajo React StrictMode.
const verifyRequestsByToken = new Map();

export function VerifyEmailPage() {
  const { verifyEmail, resendVerification, loading, clearError } = useAuth();

  const [token] = useState(() =>
    typeof window !== 'undefined' ? extractResetTokenFromHash(window.location.hash) : ''
  );
  const [verifyState, setVerifyState] = useState(() => (token ? 'verifying' : 'idle'));
  const [verifyMessage, setVerifyMessage] = useState('');

  const [correo, setCorreo] = useState('');
  const [correoError, setCorreoError] = useState('');
  const [resendDoneMsg, setResendDoneMsg] = useState('');
  const [resendErrMsg, setResendErrMsg] = useState('');

  const correoRef = useRef(null);

  useEffect(() => {
    clearError();

    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }

    let metaReferrer = document.querySelector('meta[name="referrer"]');
    let createdMeta = false;
    const previousContent = metaReferrer?.getAttribute('content') ?? null;

    if (!metaReferrer) {
      metaReferrer = document.createElement('meta');
      metaReferrer.setAttribute('name', 'referrer');
      document.head.appendChild(metaReferrer);
      createdMeta = true;
    }
    metaReferrer.setAttribute('content', 'no-referrer');

    return () => {
      if (createdMeta) {
        metaReferrer.remove();
      } else if (previousContent !== null) {
        metaReferrer.setAttribute('content', previousContent);
      } else {
        metaReferrer.removeAttribute('content');
      }
    };
  }, [clearError]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;

    let pending = verifyRequestsByToken.get(token);
    if (!pending) {
      pending = verifyEmail({ token });
      verifyRequestsByToken.set(token, pending);
    }

    pending
      .then((res) => {
        if (!active) return;
        setVerifyState('success');
        setVerifyMessage(res?.detail || 'Correo verificado correctamente');
      })
      .catch((err) => {
        if (!active) return;
        setVerifyState('error');
        setVerifyMessage(err?.detail || 'Token de verificación inválido o expirado.');
      });

    return () => {
      active = false;
    };
  }, [token, verifyEmail]);

  const handleResend = async (event) => {
    event.preventDefault();
    setCorreoError('');
    setResendDoneMsg('');
    setResendErrMsg('');

    const cleanCorreo = normalizeEmail(correo);
    setCorreo(cleanCorreo);

    if (!cleanCorreo) {
      setCorreoError('Ingresa el correo con el que te registraste.');
      correoRef.current?.focus();
      return;
    }
    if (!isValidEmail(cleanCorreo)) {
      setCorreoError('Ingresa un correo electrónico válido.');
      correoRef.current?.focus();
      return;
    }

    try {
      const res = await resendVerification(cleanCorreo);
      setResendDoneMsg(
        res?.mensaje ||
          'Si la cuenta existe y está pendiente de verificación, recibirás un nuevo enlace por correo.'
      );
    } catch (err) {
      setResendErrMsg(err?.detail || 'No pudimos procesar el reenvío en este momento.');
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="Activación de cuenta"
      title="Verifica tu correo"
      subtitle="Confirma tu dirección de correo electrónico para activar tu cuenta de viajero."
      backTo="/login"
      backLabel="← Volver a iniciar sesión"
    >
      {verifyState === 'verifying' ? (
        <FormAlert variant="info" title="Verificando enlace…">
          Estamos validando tu enlace de confirmación. Por favor espera un momento.
        </FormAlert>
      ) : null}

      {verifyState === 'success' ? (
        <div className="grid gap-4">
          <FormAlert variant="success" title="¡Correo verificado!">
            {verifyMessage || 'Tu cuenta quedó activa. Ya puedes iniciar sesión y comprar tiquetes.'}
          </FormAlert>
          <Link
            to="/login"
            state={{ notice: 'Correo verificado correctamente. Ya puedes iniciar sesión.' }}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f]"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : null}

      {verifyState === 'error' ? (
        <FormAlert variant="error" title="No pudimos verificar tu correo">
          {verifyMessage}
        </FormAlert>
      ) : null}

      {verifyState !== 'success' && verifyState !== 'verifying' ? (
        <div className="grid gap-4">
          {verifyState === 'idle' ? (
            <FormAlert variant="info" title="¿No te llegó el correo de confirmación?">
              Ingresa tu correo para recibir un nuevo enlace de verificación. Si ya abriste el enlace
              de tu correo, asegúrate de haberlo abierto completo.
            </FormAlert>
          ) : null}

          {resendDoneMsg ? (
            <FormAlert variant="success" title="Solicitud procesada">
              {resendDoneMsg}
            </FormAlert>
          ) : null}
          {resendErrMsg ? <FormAlert variant="error">{resendErrMsg}</FormAlert> : null}

          <form onSubmit={handleResend} method="POST" noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="verify-correo" className="text-xs font-bold text-[#53675d]">
                Correo electrónico <span aria-hidden="true" className="text-[#a64740]">*</span>
              </label>
              <input
                ref={correoRef}
                id="verify-correo"
                name="correo"
                type="email"
                value={correo}
                onChange={(e) => {
                  setCorreo(e.target.value);
                  if (correoError) setCorreoError('');
                }}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                aria-invalid={correoError ? 'true' : 'false'}
                aria-describedby={correoError ? 'verify-correo-error' : undefined}
                className="via-input"
              />
              {correoError ? (
                <p id="verify-correo-error" className="text-xs font-medium text-[#a64740]">
                  {correoError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Enviando enlace…' : 'Reenviar enlace de verificación'}
            </button>
          </form>
        </div>
      ) : null}
    </AuthSplitLayout>
  );
}
