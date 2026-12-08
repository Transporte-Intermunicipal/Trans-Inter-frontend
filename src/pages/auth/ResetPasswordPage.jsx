import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { PasswordField } from '../../components/common/PasswordField';
import { AuthSplitLayout } from '../../components/layout/AuthSplitLayout';
import { useAuth } from '../../hooks/useAuth';
import {
  extractResetTokenFromHash,
  getPasswordRequirements,
  validatePasswordStrength,
} from '../../utils/authValidation';

export function ResetPasswordPage() {
  const { resetPassword, loading, clearError } = useAuth();

  // Captura inicial del token únicamente desde #token=... antes de limpiar el fragmento de la URL.
  const [resetToken, setResetToken] = useState(() =>
    typeof window !== 'undefined' ? extractResetTokenFromHash(window.location.hash) : ''
  );
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [completed, setCompleted] = useState(false);

  const passwordRef = useRef(null);

  useEffect(() => {
    clearError();

    // Limpia inmediatamente #token=... de la barra de direcciones para evitar exposición o historial.
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }

    // Fuerza Referrer-Policy: no-referrer mientras esta vista esté montada.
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    if (!resetToken) {
      setServerError(
        'No se encontró un token válido en el enlace. Solicita un nuevo correo de recuperación.'
      );
      return;
    }

    setTouched(true);
    const error = validatePasswordStrength(nuevaPassword);
    setFieldError(error);
    if (error) {
      passwordRef.current?.focus();
      return;
    }

    try {
      await resetPassword({
        token: resetToken,
        nueva_password: nuevaPassword,
      });
      setResetToken('');
      setNuevaPassword('');
      setCompleted(true);
    } catch (err) {
      setServerError(err?.detail || 'El enlace de recuperación es inválido o expiró.');
    }
  };

  const rulesStatus = getPasswordRequirements(nuevaPassword);

  return (
    <AuthSplitLayout
      eyebrow="Restablecer acceso"
      title="Define tu nueva contraseña"
      subtitle="Por tu seguridad, el enlace es de un solo uso y tiene vigencia limitada."
      backTo="/login"
      backLabel="← Volver a iniciar sesión"
    >
      {completed ? (
        <div className="grid gap-4">
          <FormAlert variant="success" title="Contraseña restablecida correctamente">
            Ya puedes iniciar sesión con tu nueva contraseña. Todas las sesiones anteriores fueron revocadas.
          </FormAlert>
          <Link
            to="/login"
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f]"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      ) : (
        <>
          {!resetToken ? (
            <FormAlert variant="warning" title="Enlace incompleto o expirado">
              No encontramos el token de recuperación en la dirección (#token=...). Solicita un nuevo enlace para continuar.
            </FormAlert>
          ) : null}

          {serverError ? <FormAlert variant="error">{serverError}</FormAlert> : null}

          <form onSubmit={handleSubmit} method="POST" noValidate className="grid gap-4">
            <PasswordField
              id="reset-nueva-password"
              name="nueva_password"
              label="Nueva contraseña"
              value={nuevaPassword}
              onChange={(e) => {
                setNuevaPassword(e.target.value);
                if (touched) setFieldError('');
              }}
              onBlur={(e) => {
                setTouched(true);
                setFieldError(validatePasswordStrength(e.target.value));
              }}
              autoComplete="new-password"
              enterKeyHint="done"
              required
              minLength={8}
              showRulesList
              rulesStatus={rulesStatus}
              error={fieldError}
              inputRef={passwordRef}
            />

            <button
              type="submit"
              disabled={loading || !resetToken}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Guardando nueva contraseña…' : 'Restablecer contraseña'}
            </button>
          </form>

          <p className="text-center text-xs text-[#72817a]">
            ¿Necesitas un enlace nuevo?{' '}
            <Link
              to="/recuperar-password"
              className="font-semibold text-[#143c35] underline underline-offset-4 hover:text-[#245d4f]"
            >
              Solicitar recuperación
            </Link>
          </p>
        </>
      )}
    </AuthSplitLayout>
  );
}
