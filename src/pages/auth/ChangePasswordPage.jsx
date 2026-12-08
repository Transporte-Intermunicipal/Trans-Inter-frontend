import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { PasswordField } from '../../components/common/PasswordField';
import { AppShell } from '../../components/layout/AppShell';
import { useAuth } from '../../hooks/useAuth';
import {
  getPasswordRequirements,
  validatePasswordStrength,
} from '../../utils/authValidation';

export function ChangePasswordPage() {
  const { changePassword, loading, clearError } = useAuth();

  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [touched, setTouched] = useState({ actual: false, nueva: false });
  const [fieldErrors, setFieldErrors] = useState({ actual: '', nueva: '' });
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const actualRef = useRef(null);
  const nuevaRef = useRef(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const validateActual = (value) => (value ? '' : 'Ingresa tu contraseña actual.');

  const validateNueva = (value, current) => {
    const baseError = validatePasswordStrength(value);
    if (baseError) return baseError;
    if (current && value === current) {
      return 'La nueva contraseña debe ser diferente a la actual.';
    }
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setSuccessMessage('');

    const errors = {
      actual: validateActual(passwordActual),
      nueva: validateNueva(passwordNueva, passwordActual),
    };
    setTouched({ actual: true, nueva: true });
    setFieldErrors(errors);

    if (errors.actual) {
      actualRef.current?.focus();
      return;
    }
    if (errors.nueva) {
      nuevaRef.current?.focus();
      return;
    }

    try {
      await changePassword({
        password_actual: passwordActual,
        password_nueva: passwordNueva,
      });
      setPasswordActual('');
      setPasswordNueva('');
      setTouched({ actual: false, nueva: false });
      setFieldErrors({ actual: '', nueva: '' });
      setFormKey((prev) => prev + 1);
      setSuccessMessage(
        'Contraseña actualizada correctamente. Tu token de sesión fue renovado sin cerrar sesión.'
      );
    } catch (err) {
      setServerError(err?.detail || 'No fue posible actualizar la contraseña.');
    }
  };

  const rulesStatus = getPasswordRequirements(passwordNueva);

  return (
    <AppShell sectionTitle="Cambiar contraseña">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold tracking-[2px] text-[#72817a] uppercase">
            Plataforma VÍA / Seguridad de cuenta
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.8px] text-[#172e2a]">
            Cambiar contraseña
          </h1>
          <p className="mt-1.5 text-sm text-[#72817a]">
            Actualiza tu clave actual manteniendo activa tu sesión en este dispositivo.
          </p>
        </div>

        <Link
          to="/cuenta"
          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-2 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
        >
          ← Volver a mi cuenta
        </Link>
      </div>

      <section className="max-w-[540px] rounded-[18px] border border-[#e3e7df] bg-white p-6">
        <div className="grid gap-4">
          {successMessage ? <FormAlert variant="success">{successMessage}</FormAlert> : null}
          {serverError ? <FormAlert variant="error">{serverError}</FormAlert> : null}

          <form key={formKey} onSubmit={handleSubmit} method="POST" noValidate className="grid gap-4">
            <PasswordField
              id="change-password-actual"
              name="password_actual"
              label="Contraseña actual"
              value={passwordActual}
              onChange={(e) => {
                setPasswordActual(e.target.value);
                if (touched.actual) {
                  setFieldErrors((prev) => ({ ...prev, actual: '' }));
                }
              }}
              onBlur={(e) => {
                setTouched((prev) => ({ ...prev, actual: true }));
                setFieldErrors((prev) => ({ ...prev, actual: validateActual(e.target.value) }));
              }}
              autoComplete="current-password"
              enterKeyHint="next"
              required
              error={fieldErrors.actual}
              inputRef={actualRef}
            />

            <PasswordField
              id="change-password-nueva"
              name="password_nueva"
              label="Nueva contraseña"
              value={passwordNueva}
              onChange={(e) => {
                setPasswordNueva(e.target.value);
                if (touched.nueva) {
                  setFieldErrors((prev) => ({ ...prev, nueva: '' }));
                }
              }}
              onBlur={(e) => {
                setTouched((prev) => ({ ...prev, nueva: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  nueva: validateNueva(e.target.value, passwordActual),
                }));
              }}
              autoComplete="new-password"
              enterKeyHint="done"
              required
              minLength={8}
              showRulesList
              rulesStatus={rulesStatus}
              error={fieldErrors.nueva}
              inputRef={nuevaRef}
            />

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Actualizando…' : 'Guardar nueva contraseña'}
              </button>
              <Link
                to="/cuenta"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[10px] border border-[#dce3d9] bg-white px-4 py-3 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
              >
                Cancelar
              </Link>
            </div>
          </form>
        </div>
      </section>
    </AppShell>
  );
}
