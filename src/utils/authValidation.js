export const TIPOS_DOCUMENTO = [
  { value: 'CC', label: 'CC — Cédula de ciudadanía' },
  { value: 'CE', label: 'CE — Cédula de extranjería' },
  { value: 'PAS', label: 'PAS — Pasaporte' },
];

export const ROLE_LABELS = {
  administrador: 'Administrador',
  operador: 'Operador',
  pasajero: 'Pasajero',
};

export function normalizeText(value) {
  return String(value ?? '').trim();
}

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeDocument(value) {
  return String(value ?? '').trim().toUpperCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

export function getPasswordRequirements(password) {
  const value = String(password ?? '');
  return {
    minLength: value.length >= 8,
    uppercase: /[A-Z]/.test(value),
    lowercase: /[a-z]/.test(value),
    number: /[0-9]/.test(value),
  };
}

export function validatePasswordStrength(password) {
  const value = String(password ?? '');
  if (!value) {
    return 'Ingresa una contraseña.';
  }
  if (value.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (!/[A-Z]/.test(value)) {
    return 'La contraseña debe incluir al menos una letra mayúscula.';
  }
  if (!/[a-z]/.test(value)) {
    return 'La contraseña debe incluir al menos una letra minúscula.';
  }
  if (!/[0-9]/.test(value)) {
    return 'La contraseña debe incluir al menos un número.';
  }
  return '';
}

export function extractResetTokenFromHash(hash) {
  const raw = String(hash ?? '').replace(/^#/, '');
  if (!raw) return '';
  const params = new URLSearchParams(raw);
  return String(params.get('token') ?? '').trim();
}

export function getHomePathForRole(rol) {
  if (rol === 'administrador' || rol === 'operador') {
    return '/panel';
  }
  return '/cuenta';
}
