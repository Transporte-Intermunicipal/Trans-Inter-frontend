import { apiRequest } from './client';
import {
  normalizeDocument,
  normalizeEmail,
  normalizeText,
} from '../utils/authValidation';

export async function registerUser({
  nombre,
  correo,
  tipo_documento,
  numero_documento,
  telefono,
  password,
  acepta_terminos,
}) {
  const cleanPhone = normalizeText(telefono);

  const payload = {
    nombre: normalizeText(nombre),
    correo: normalizeEmail(correo),
    tipo_documento: normalizeDocument(tipo_documento),
    numero_documento: normalizeDocument(numero_documento),
    password,
    acepta_terminos: Boolean(acepta_terminos),
  };

  if (cleanPhone) {
    payload.telefono = cleanPhone;
  }

  return apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
    auth: false,
    handleUnauthorized: false,
  });
}

export async function loginUser({ correo, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: {
      correo: normalizeEmail(correo),
      password,
    },
    auth: false,
    handleUnauthorized: false,
  });
}

export async function getMe() {
  return apiRequest('/auth/me', {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
  });
}

export async function forgotPassword({ correo }) {
  return apiRequest('/auth/password/forgot', {
    method: 'POST',
    body: {
      correo: normalizeEmail(correo),
    },
    auth: false,
    handleUnauthorized: false,
  });
}

export async function resetPassword({ token, nueva_password }) {
  return apiRequest('/auth/password/reset', {
    method: 'POST',
    body: {
      token: String(token ?? '').trim(),
      nueva_password,
    },
    auth: false,
    handleUnauthorized: false,
    referrerPolicy: 'no-referrer',
  });
}

export async function changePassword({ password_actual, password_nueva }) {
  return apiRequest('/auth/password/change', {
    method: 'POST',
    body: {
      password_actual,
      password_nueva,
    },
    auth: true,
    handleUnauthorized: true,
  });
}

export async function refreshSession({ refresh_token }) {
  return apiRequest('/auth/refresh', {
    method: 'POST',
    body: {
      refresh_token: String(refresh_token ?? '').trim(),
    },
    auth: false,
    allowRefresh: false,
    handleUnauthorized: false,
  });
}

export async function logoutSession({ refresh_token }) {
  return apiRequest('/auth/logout', {
    method: 'POST',
    body: {
      refresh_token: String(refresh_token ?? '').trim(),
    },
    auth: false,
    allowRefresh: false,
    handleUnauthorized: false,
  });
}

export async function logoutAllSessions() {
  return apiRequest('/auth/logout-all', {
    method: 'POST',
    auth: true,
    allowRefresh: true,
    handleUnauthorized: true,
  });
}

export async function verifyEmail({ token }) {
  return apiRequest('/auth/verify-email', {
    method: 'POST',
    body: {
      token: String(token ?? '').trim(),
    },
    auth: false,
    allowRefresh: false,
    handleUnauthorized: false,
    referrerPolicy: 'no-referrer',
  });
}

export async function resendVerification({ correo }) {
  return apiRequest('/auth/resend-verification', {
    method: 'POST',
    body: {
      correo: normalizeEmail(correo),
    },
    auth: false,
    allowRefresh: false,
    handleUnauthorized: false,
  });
}
