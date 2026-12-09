const API_BASE_URL = String(
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'
).replace(/\/+$/, '');

let tokenProvider = () => null;
let refreshHandler = null;
let unauthorizedHandler = null;

export function configureApiAuth({ getToken, onRefresh, onUnauthorized }) {
  if (typeof getToken === 'function') {
    tokenProvider = getToken;
  }
  if (typeof onRefresh === 'function') {
    refreshHandler = onRefresh;
  }
  if (typeof onUnauthorized === 'function') {
    unauthorizedHandler = onUnauthorized;
  }
}

export class ApiError extends Error {
  constructor({ status, detail, codigo = null, detalles = null }) {
    super(detail || 'Ocurrió un error inesperado');
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail || 'Ocurrió un error inesperado';
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

const FIELD_LABELS = {
  nombre: 'Nombre completo',
  correo: 'Correo electrónico',
  tipo_documento: 'Tipo de documento',
  numero_documento: 'Número de documento',
  telefono: 'Teléfono',
  password: 'Contraseña',
  password_actual: 'Contraseña actual',
  password_nueva: 'Nueva contraseña',
  nueva_password: 'Nueva contraseña',
  acepta_terminos: 'Términos y condiciones',
  aceptar_terminos: 'Términos y condiciones',
  token: 'Token de restablecimiento',
};

function formatValidationDetail(detail) {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        const rawField = Array.isArray(item?.loc)
          ? item.loc[item.loc.length - 1]
          : null;
        const label = rawField ? FIELD_LABELS[rawField] || rawField : null;
        const msg = String(item?.msg || 'Valor inválido').replace(/^Value error,\s*/i, '');
        return label ? `${label}: ${msg}` : msg;
      })
      .join(' · ');
  }
  return null;
}

async function parseBody(response) {
  if (response.status === 204) {
    return null;
  }
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json().catch(() => null);
  }
  const text = await response.text().catch(() => '');
  return text ? { detail: text } : null;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    handleUnauthorized = true,
    allowRefresh = true,
    _retried = false,
    referrerPolicy,
    signal,
  } = options;

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${cleanPath}`;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = tokenProvider();
    if (token && !requestHeaders.has('Authorization')) {
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      referrerPolicy,
      signal,
    });
  } catch {
    throw new ApiError({
      status: 0,
      codigo: 'NETWORK_ERROR',
      detail: 'No fue posible conectar con el servidor. Verifica tu conexión o que la API esté activa.',
    });
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    const detail =
      formatValidationDetail(payload?.detail) ||
      (typeof payload?.mensaje === 'string' ? payload.mensaje : null) ||
      `Error de solicitud (${response.status})`;

    const error = new ApiError({
      status: response.status,
      detail,
      codigo: payload?.codigo ?? null,
      detalles: payload?.detalles ?? null,
    });

    if (
      response.status === 401 &&
      auth &&
      allowRefresh &&
      !_retried &&
      typeof refreshHandler === 'function'
    ) {
      const nextToken = await refreshHandler().catch(() => null);
      if (nextToken) {
        return apiRequest(path, {
          ...options,
          headers,
          _retried: true,
        });
      }
    }

    if (response.status === 401 && handleUnauthorized && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    throw error;
  }

  return payload;
}

export async function apiBlobRequest(path, options = {}) {
  const { auth = true, allowRefresh = true, _retried = false, signal } = options;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${cleanPath}`;

  const requestHeaders = new Headers();
  if (auth) {
    const token = tokenProvider();
    if (token) {
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  let response;
  try {
    response = await fetch(url, { method: 'GET', headers: requestHeaders, signal });
  } catch {
    throw new ApiError({
      status: 0,
      codigo: 'NETWORK_ERROR',
      detail: 'No fue posible conectar con el servidor.',
    });
  }

  if (
    response.status === 401 &&
    auth &&
    allowRefresh &&
    !_retried &&
    typeof refreshHandler === 'function'
  ) {
    const nextToken = await refreshHandler().catch(() => null);
    if (nextToken) {
      return apiBlobRequest(path, { ...options, _retried: true });
    }
  }

  if (!response.ok) {
    const payload = await parseBody(response);
    throw new ApiError({
      status: response.status,
      detail:
        formatValidationDetail(payload?.detail) || `Error al descargar archivo (${response.status})`,
      codigo: payload?.codigo ?? null,
    });
  }

  return response.blob();
}
