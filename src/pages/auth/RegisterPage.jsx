import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FormAlert } from '../../components/common/FormAlert';
import { PasswordField } from '../../components/common/PasswordField';
import { AuthSplitLayout } from '../../components/layout/AuthSplitLayout';
import { useAuth } from '../../hooks/useAuth';
import {
  TIPOS_DOCUMENTO,
  getPasswordRequirements,
  isValidEmail,
  normalizeDocument,
  normalizeEmail,
  normalizeText,
  validatePasswordStrength,
} from '../../utils/authValidation';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, loading, clearError } = useAuth();

  const [form, setForm] = useState({
    nombre: '',
    tipo_documento: 'CC',
    numero_documento: '',
    correo: '',
    telefono: '',
    password: '',
    acepta_terminos: false,
  });

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const nombreRef = useRef(null);
  const docRef = useRef(null);
  const correoRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const terminosRef = useRef(null);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const validateField = (name, value) => {
    if (name === 'nombre') {
      const clean = normalizeText(value);
      if (!clean) return 'El nombre completo es obligatorio.';
      if (clean.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
      return '';
    }
    if (name === 'tipo_documento') {
      if (!['CC', 'CE', 'PAS'].includes(value)) return 'Selecciona un tipo de documento válido.';
      return '';
    }
    if (name === 'numero_documento') {
      const clean = normalizeDocument(value);
      if (!clean) return 'El número de documento es obligatorio.';
      if (clean.length < 3) return 'El número de documento debe tener al menos 3 caracteres.';
      if (clean.length > 20) return 'El número de documento no puede superar 20 caracteres.';
      return '';
    }
    if (name === 'correo') {
      const clean = normalizeEmail(value);
      if (!clean) return 'El correo electrónico es obligatorio.';
      if (!isValidEmail(clean)) return 'Ingresa un correo electrónico válido.';
      return '';
    }
    if (name === 'telefono') {
      const clean = normalizeText(value);
      if (clean.length > 20) return 'El teléfono no puede superar 20 caracteres.';
      return '';
    }
    if (name === 'password') {
      return validatePasswordStrength(value);
    }
    if (name === 'acepta_terminos') {
      return value ? '' : 'Debes aceptar los términos y condiciones para registrarte.';
    }
    return '';
  };

  const handleChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (touched[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleBlur = (name, value) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const normalized = {
      ...form,
      nombre: normalizeText(form.nombre),
      numero_documento: normalizeDocument(form.numero_documento),
      correo: normalizeEmail(form.correo),
      telefono: normalizeText(form.telefono),
    };
    setForm(normalized);

    const errors = {
      nombre: validateField('nombre', normalized.nombre),
      tipo_documento: validateField('tipo_documento', normalized.tipo_documento),
      numero_documento: validateField('numero_documento', normalized.numero_documento),
      correo: validateField('correo', normalized.correo),
      telefono: validateField('telefono', normalized.telefono),
      password: validateField('password', normalized.password),
      acepta_terminos: validateField('acepta_terminos', normalized.acepta_terminos),
    };

    setTouched({
      nombre: true,
      tipo_documento: true,
      numero_documento: true,
      correo: true,
      telefono: true,
      password: true,
      acepta_terminos: true,
    });
    setFieldErrors(errors);

    const refOrder = [
      ['nombre', nombreRef],
      ['numero_documento', docRef],
      ['correo', correoRef],
      ['telefono', phoneRef],
      ['password', passwordRef],
      ['acepta_terminos', terminosRef],
    ];
    for (const [key, ref] of refOrder) {
      if (errors[key]) {
        ref.current?.focus();
        return;
      }
    }

    try {
      const usuario = await register(normalized);
      const notice =
        usuario?.estado === 'pendiente_verificacion'
          ? 'Cuenta creada. Revisa tu correo para verificar la cuenta antes de iniciar sesión.'
          : 'Cuenta creada correctamente. Ya puedes iniciar sesión.';
      navigate('/login', {
        replace: true,
        state: { notice },
      });
    } catch (err) {
      setServerError(err?.detail || 'No fue posible completar el registro.');
    }
  };

  const rulesStatus = getPasswordRequirements(form.password);

  return (
    <AuthSplitLayout
      wide
      eyebrow="Nueva cuenta"
      title="Crea tu cuenta"
      subtitle="Regístrate como pasajero para reservar sillas y gestionar tus tiquetes."
    >
      {serverError ? <FormAlert variant="error">{serverError}</FormAlert> : null}

      <form onSubmit={handleSubmit} method="POST" noValidate className="grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="reg-nombre" className="text-xs font-bold text-[#53675d]">
            Nombre completo <span aria-hidden="true" className="text-[#a64740]">*</span>
          </label>
          <input
            ref={nombreRef}
            id="reg-nombre"
            name="nombre"
            type="text"
            value={form.nombre}
            onChange={(e) => handleChange('nombre', e.target.value)}
            onBlur={(e) => handleBlur('nombre', e.target.value)}
            autoComplete="name"
            enterKeyHint="next"
            required
            minLength={2}
            maxLength={150}
            aria-invalid={fieldErrors.nombre ? 'true' : 'false'}
            aria-describedby={fieldErrors.nombre ? 'reg-nombre-error' : undefined}
            className="via-input"
          />
          {fieldErrors.nombre ? (
            <p id="reg-nombre-error" className="text-xs font-medium text-[#a64740]">
              {fieldErrors.nombre}
            </p>
          ) : null}
        </div>

        <fieldset className="grid gap-2">
          <legend className="text-xs font-bold text-[#53675d]">
            Tipo de documento <span aria-hidden="true" className="text-[#a64740]">*</span>
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {TIPOS_DOCUMENTO.map((item) => {
              const checked = form.tipo_documento === item.value;
              return (
                <label
                  key={item.value}
                  htmlFor={`reg-tipo-${item.value}`}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-xs font-bold transition ${
                    checked
                      ? 'border-[#143c35] bg-[#d6edbb] text-[#143c35]'
                      : 'border-[#dce3d9] bg-white text-[#53675d] hover:bg-[#f4f5f0]'
                  }`}
                >
                  <input
                    id={`reg-tipo-${item.value}`}
                    type="radio"
                    name="tipo_documento"
                    value={item.value}
                    checked={checked}
                    onChange={(e) => handleChange('tipo_documento', e.target.value)}
                    className="accent-[#143c35]"
                  />
                  <span>{item.value}</span>
                </label>
              );
            })}
          </div>
          <p className="text-xs text-[#72817a]">
            Aplica para mayores de edad con cédula o pasaporte.
          </p>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor="reg-doc" className="text-xs font-bold text-[#53675d]">
              Número de documento <span aria-hidden="true" className="text-[#a64740]">*</span>
            </label>
            <input
              ref={docRef}
              id="reg-doc"
              name="numero_documento"
              type="text"
              value={form.numero_documento}
              onChange={(e) => handleChange('numero_documento', e.target.value)}
              onBlur={(e) => handleBlur('numero_documento', e.target.value)}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              required
              minLength={3}
              maxLength={20}
              aria-invalid={fieldErrors.numero_documento ? 'true' : 'false'}
              aria-describedby={fieldErrors.numero_documento ? 'reg-doc-error' : undefined}
              className="via-input"
            />
            {fieldErrors.numero_documento ? (
              <p id="reg-doc-error" className="text-xs font-medium text-[#a64740]">
                {fieldErrors.numero_documento}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor="reg-tel" className="text-xs font-bold text-[#53675d]">
              Teléfono <span className="font-normal text-[#72817a]">(opcional)</span>
            </label>
            <input
              ref={phoneRef}
              id="reg-tel"
              name="telefono"
              type="tel"
              inputMode="tel"
              value={form.telefono}
              onChange={(e) => handleChange('telefono', e.target.value)}
              onBlur={(e) => handleBlur('telefono', e.target.value)}
              autoComplete="tel"
              enterKeyHint="next"
              maxLength={20}
              aria-invalid={fieldErrors.telefono ? 'true' : 'false'}
              aria-describedby={fieldErrors.telefono ? 'reg-tel-error' : undefined}
              className="via-input"
            />
            {fieldErrors.telefono ? (
              <p id="reg-tel-error" className="text-xs font-medium text-[#a64740]">
                {fieldErrors.telefono}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="reg-correo" className="text-xs font-bold text-[#53675d]">
            Correo electrónico <span aria-hidden="true" className="text-[#a64740]">*</span>
          </label>
          <p id="reg-correo-hint" className="text-xs text-[#72817a]">
            Formato: usuario@dominio.com
          </p>
          <input
            ref={correoRef}
            id="reg-correo"
            name="correo"
            type="email"
            value={form.correo}
            onChange={(e) => handleChange('correo', e.target.value)}
            onBlur={(e) => handleBlur('correo', e.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
            aria-invalid={fieldErrors.correo ? 'true' : 'false'}
            aria-describedby={
              fieldErrors.correo ? 'reg-correo-hint reg-correo-error' : 'reg-correo-hint'
            }
            className="via-input"
          />
          {fieldErrors.correo ? (
            <p id="reg-correo-error" className="text-xs font-medium text-[#a64740]">
              {fieldErrors.correo}
            </p>
          ) : null}
        </div>

        <PasswordField
          id="reg-password"
          name="password"
          label="Contraseña"
          value={form.password}
          onChange={(e) => handleChange('password', e.target.value)}
          onBlur={(e) => handleBlur('password', e.target.value)}
          autoComplete="new-password"
          enterKeyHint="done"
          required
          minLength={8}
          showRulesList
          rulesStatus={rulesStatus}
          error={fieldErrors.password}
          inputRef={passwordRef}
        />

        <div className="grid gap-1.5">
          <div className="flex items-start gap-3 rounded-xl border border-[#dce3d9] bg-white px-3.5 py-3">
            <input
              ref={terminosRef}
              id="reg-terminos"
              name="acepta_terminos"
              type="checkbox"
              checked={form.acepta_terminos}
              onChange={(e) => {
                const checked = e.target.checked;
                setForm((prev) => ({ ...prev, acepta_terminos: checked }));
                setTouched((prev) => ({ ...prev, acepta_terminos: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  acepta_terminos: validateField('acepta_terminos', checked),
                }));
              }}
              required
              aria-invalid={fieldErrors.acepta_terminos ? 'true' : 'false'}
              aria-describedby={fieldErrors.acepta_terminos ? 'reg-terminos-error' : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-[#143c35]"
            />
            <label htmlFor="reg-terminos" className="text-xs leading-relaxed text-[#53675d]">
              Acepto los términos y condiciones del servicio y declaro ser mayor de edad.{' '}
              <span aria-hidden="true" className="text-[#a64740]">*</span>
            </label>
          </div>
          {fieldErrors.acepta_terminos ? (
            <p id="reg-terminos-error" className="text-xs font-medium text-[#a64740]">
              {fieldErrors.acepta_terminos}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#143c35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245d4f] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{loading ? 'Creando cuenta…' : 'Crear cuenta'}</span>
        </button>
      </form>

      <div className="grid gap-2 border-t border-[#e3e7df] pt-4">
        <Link
          to="/login"
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] border border-[#dce3d9] bg-white px-5 py-3 text-xs font-bold text-[#172e2a] transition hover:bg-[#edf2e7]"
        >
          Ya tengo una cuenta · Iniciar sesión
        </Link>
        <p className="text-center text-xs text-[#72817a]">
          ¿Ya te registraste y necesitas activar tu cuenta?{' '}
          <Link
            to="/verificar-correo"
            className="font-semibold text-[#143c35] underline underline-offset-4 hover:text-[#245d4f]"
          >
            Reenviar verificación
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
