import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { PasswordField } from '../../components/common/PasswordField';
import { AuthSplitLayout } from '../../components/layout/AuthSplitLayout';
import { useAuth } from '../../hooks/useAuth';
import {
  getHomePathForRole,
  isValidEmail,
  normalizeEmail,
} from '../../utils/authValidation';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    login,
    resendVerification,
    loading,
    sessionNotice,
    clearSessionNotice,
    clearError,
  } = useAuth();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ correo: false, password: false });
  const [fieldErrors, setFieldErrors] = useState({ correo: '', password: '' });
  const [serverError, setServerError] = useState('');
  const [serverVariant, setServerVariant] = useState('error');
  const [needsVerify, setNeedsVerify] = useState(false);
  const [resendMsg, setResendMsg] = useState('');

  const correoRef = useRef(null);
  const passwordRef = useRef(null);

  const routeNotice = location.state?.notice || '';
  const bannerNotice = routeNotice || sessionNotice || '';

  useEffect(() => {
    clearError();
    return () => {
      clearSessionNotice();
    };
  }, [clearError, clearSessionNotice]);

  const validateField = (field, rawValue) => {
    if (field === 'correo') {
      const normalized = normalizeEmail(rawValue);
      if (!normalized) return 'Ingresa tu correo electrónico.';
      if (!isValidEmail(normalized)) return 'Ingresa un correo electrónico válido (ej. usuario@dominio.com).';
      return '';
    }
    if (field === 'password') {
      if (!rawValue) return 'Ingresa tu contraseña.';
      return '';
    }
    return '';
  };

  const handleBlur = (field, rawValue) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => ({ ...prev, [field]: validateField(field, rawValue) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setServerVariant('error');
    setNeedsVerify(false);
    setResendMsg('');
    clearSessionNotice();

    const cleanCorreo = normalizeEmail(correo);
    setCorreo(cleanCorreo);

    const errors = {
      correo: validateField('correo', cleanCorreo),
      password: validateField('password', password),
    };
    setTouched({ correo: true, password: true });
    setFieldErrors(errors);

    if (errors.correo) {
      correoRef.current?.focus();
      return;
    }
    if (errors.password) {
      passwordRef.current?.focus();
      return;
    }

    try {
      const data = await login({ correo: cleanCorreo, password });
      const fromPath = location.state?.from?.pathname;
      const target =
        fromPath && fromPath !== '/login' && fromPath !== '/registro'
          ? fromPath
          : getHomePathForRole(data.usuario?.rol);
      navigate(target, { replace: true });
    } catch (err) {
      if (err?.status === 401) {
        setServerVariant('error');
        setServerError('Credenciales inválidas');
      } else if (err?.status === 403) {
        setServerVariant('warning');
        setNeedsVerify(true);
        setServerError(
          err?.detail || 'Debes verificar tu correo electrónico antes de iniciar sesión.'
        );
      } else {
        setServerVariant('error');
        setServerError(err?.detail || 'No fue posible iniciar sesión.');
      }
    }
  };

  const handleQuickResend = async () => {
    const cleanCorreo = normalizeEmail(correo);
    if (!isValidEmail(cleanCorreo)) return;
    try {
      const res = await resendVerification(cleanCorreo);
      setResendMsg(
        res?.mensaje ||
          'Si la cuenta existe y está pendiente de verificación, recibirás un nuevo enlace por correo.'
      );
    } catch (err) {
      setServerVariant('error');
      setServerError(err?.detail || 'No fue posible reenviar la verificación.');
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="Bienvenido a VÍA"
      title="Inicia sesión"
      subtitle="Accede a tu espacio de viajes o de operaciones."
    >
      {bannerNotice ? <FormAlert variant="info">{bannerNotice}</FormAlert> : null}
      {serverError ? <FormAlert variant={serverVariant}>{serverError}</FormAlert> : null}
      {resendMsg ? <FormAlert variant="success">{resendMsg}</FormAlert> : null}
      {needsVerify ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
          <span>¿No recibiste el correo de confirmación?</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={loading || !isValidEmail(normalizeEmail(correo))}
              onClick={handleQuickResend}
              className="font-bold text-[#143c35] underline underline-offset-2 hover:text-[#245d4f] disabled:opacity-50"
            >
              Reenviar enlace ahora
            </button>
            <Link to="/verificar-correo" className="font-semibold text-amber-900 underline">
              Abrir verificación
            </Link>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} method="POST" noValidate className="grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="login-correo" className="text-xs font-bold text-[#53675d]">
            Correo electrónico <span aria-hidden="true" className="text-[#a64740]">*</span>
          </label>
          <input
            ref={correoRef}
            id="login-correo"
            name="correo"
            type="email"
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (touched.correo) {
                setFieldErrors((prev) => ({ ...prev, correo: '' }));
              }
            }}
            onBlur={(e) => handleBlur('correo', e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
            aria-invalid={fieldErrors.correo ? 'true' : 'false'}
            aria-describedby={fieldErrors.correo ? 'login-correo-error' : undefined}
            className="via-input"
          />
          {fieldErrors.correo ? (
            <p id="login-correo-error" className="text-xs font-medium text-[#a64740]">
              {fieldErrors.correo}
            </p>
          ) : null}
        </div>

        <PasswordField
          id="login-password"
          name="password"
          label="Contraseña"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (touched.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }));
            }
          }}
          onBlur={(e) => handleBlur('password', e.target.value)}
          autoComplete="current-password"
          enterKeyHint="done"
          required
          error={fieldErrors.password}
          inputRef={passwordRef}
        />

        <div className="flex items-center justify-end">
          <Link
            to="/recuperar-password"
            className="text-xs font-semibold text-[#143c35] underline decoration-[#8cae73] underline-offset-4 hover:text-[#245d4f]"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{loading ? 'Ingresando…' : 'Ingresar'}</span>
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 12h16m-6-6l6 6-6 6" />
          </svg>
        </button>
      </form>

      <div className="border-t border-[#e3e7df] pt-4">
        <Link
          to="/registro"
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] border border-[#dce3d9] bg-white px-5 py-3 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
        >
          Crear cuenta de viajero
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
