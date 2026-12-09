import { apiRequest } from './client';

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function getAdminSummary({ fecha_desde, fecha_hasta } = {}, signal) {
  return apiRequest(`/admin/reportes/resumen${buildQuery({ fecha_desde, fecha_hasta })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getAdminOccupancy({ fecha_desde, fecha_hasta, ruta_id, estado, pagina = 1, tamano = 20 }, signal) {
  return apiRequest(
    `/admin/reportes/ocupacion${buildQuery({
      fecha_desde,
      fecha_hasta,
      ruta_id,
      estado,
      pagina,
      tamano,
    })}`,
    {
      method: 'GET',
      auth: true,
      handleUnauthorized: true,
      signal,
    }
  );
}

export function getAdminSalesByRoute({ fecha_desde, fecha_hasta, ruta_id, pagina = 1, tamano = 20 }, signal) {
  return apiRequest(
    `/admin/reportes/ventas-por-ruta${buildQuery({
      fecha_desde,
      fecha_hasta,
      ruta_id,
      pagina,
      tamano,
    })}`,
    {
      method: 'GET',
      auth: true,
      handleUnauthorized: true,
      signal,
    }
  );
}

export function listAdminBuses({ pagina = 1, tamano = 50, estado, q } = {}, signal) {
  return apiRequest(`/admin/buses${buildQuery({ pagina, tamano, estado, q })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listAdminConductors({ pagina = 1, tamano = 50, estado, q } = {}, signal) {
  return apiRequest(`/admin/conductores${buildQuery({ pagina, tamano, estado, q })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listAdminTerminals({ pagina = 1, tamano = 50, estado, q } = {}, signal) {
  return apiRequest(`/admin/terminales${buildQuery({ pagina, tamano, estado, q })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listAdminRoutes({ pagina = 1, tamano = 50, estado } = {}, signal) {
  return apiRequest(`/admin/rutas${buildQuery({ pagina, tamano, estado })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listDocumentAlerts({ pagina = 1, tamano = 20, origen } = {}, signal) {
  return apiRequest(`/admin/alertas/documentos${buildQuery({ pagina, tamano, origen })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listTripsAtRisk({ pagina = 1, tamano = 20 } = {}, signal) {
  return apiRequest(`/admin/alertas/viajes-en-riesgo${buildQuery({ pagina, tamano })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

// --- CRUD Terminales ---
export function createAdminTerminal({ nombre, ciudad, departamento, direccion }) {
  return apiRequest('/admin/terminales', {
    method: 'POST',
    body: { nombre, ciudad, departamento, direccion },
    auth: true,
    handleUnauthorized: true,
  });
}

export function updateAdminTerminal(terminalId, payload) {
  return apiRequest(`/admin/terminales/${Number(terminalId)}`, {
    method: 'PATCH',
    body: payload,
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminTerminalState(terminalId, estado) {
  return apiRequest(`/admin/terminales/${Number(terminalId)}/estado`, {
    method: 'PATCH',
    body: { estado },
    auth: true,
    handleUnauthorized: true,
  });
}

// --- CRUD Rutas y Paradas ---
export function getAdminRouteDetail(rutaId, signal) {
  return apiRequest(`/admin/rutas/${Number(rutaId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function createAdminRoute({
  terminal_origen_id,
  terminal_destino_id,
  distancia_km,
  duracion_estimada_min,
  precio,
}) {
  return apiRequest('/admin/rutas', {
    method: 'POST',
    body: {
      terminal_origen_id: Number(terminal_origen_id),
      terminal_destino_id: Number(terminal_destino_id),
      distancia_km: Number(distancia_km),
      duracion_estimada_min: Number(duracion_estimada_min),
      precio: Number(precio),
    },
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminRouteState(rutaId, estado) {
  return apiRequest(`/admin/rutas/${Number(rutaId)}/estado`, {
    method: 'PATCH',
    body: { estado },
    auth: true,
    handleUnauthorized: true,
  });
}

export function replaceAdminRouteStops(rutaId, paradas) {
  return apiRequest(`/admin/rutas/${Number(rutaId)}/paradas`, {
    method: 'PUT',
    body: { paradas },
    auth: true,
    handleUnauthorized: true,
  });
}

// --- CRUD Buses y Documentos ---
export function getAdminBusDetail(busId, signal) {
  return apiRequest(`/admin/buses/${Number(busId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function createAdminBus({ placa, modelo, terminal_actual_id, capacidad }) {
  return apiRequest('/admin/buses', {
    method: 'POST',
    body: {
      placa: String(placa ?? '').trim().toUpperCase(),
      modelo: String(modelo ?? '').trim(),
      terminal_actual_id: Number(terminal_actual_id),
      capacidad: Number(capacidad),
    },
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminBusState(busId, estado) {
  return apiRequest(`/admin/buses/${Number(busId)}/estado`, {
    method: 'PATCH',
    body: { estado },
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminBusLocation(busId, terminal_id) {
  return apiRequest(`/admin/buses/${Number(busId)}/ubicacion`, {
    method: 'PATCH',
    body: { terminal_id: Number(terminal_id) },
    auth: true,
    handleUnauthorized: true,
  });
}

export function registerBusDocument(busId, { tipo, numero, fecha_vencimiento }) {
  return apiRequest(`/admin/buses/${Number(busId)}/documentos`, {
    method: 'POST',
    body: { tipo, numero, fecha_vencimiento },
    auth: true,
    handleUnauthorized: true,
  });
}

// --- CRUD Conductores ---
export function createAdminConductor(payload) {
  return apiRequest('/admin/conductores', {
    method: 'POST',
    body: payload,
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminConductorState(conductorId, estado) {
  return apiRequest(`/admin/conductores/${Number(conductorId)}/estado`, {
    method: 'PATCH',
    body: { estado },
    auth: true,
    handleUnauthorized: true,
  });
}

// --- Finanzas: Pagos en revision, Reembolsos y Compras ---
export function listAdminPaymentsInRevision({ pagina = 1, tamano = 20 } = {}, signal) {
  return apiRequest(`/admin/pagos/en-revision${buildQuery({ pagina, tamano })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function validatePaymentRevision(pagoId, observacion) {
  return apiRequest(`/admin/pagos/${Number(pagoId)}/validar`, {
    method: 'POST',
    body: { observacion },
    auth: true,
    handleUnauthorized: true,
  });
}

export function discardPaymentRevision(pagoId, observacion) {
  return apiRequest(`/admin/pagos/${Number(pagoId)}/descartar`, {
    method: 'POST',
    body: { observacion },
    auth: true,
    handleUnauthorized: true,
  });
}

export function listAdminRefunds({ pagina = 1, tamano = 30, estado, motivo } = {}, signal) {
  return apiRequest(`/admin/reembolsos${buildQuery({ pagina, tamano, estado, motivo })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function resolveAdminRefund(reembolsoId, { accion, referencia_externa, observacion }) {
  const body = { accion, observacion };
  if (referencia_externa) body.referencia_externa = referencia_externa;
  return apiRequest(`/admin/reembolsos/${Number(reembolsoId)}/resolver`, {
    method: 'POST',
    body,
    auth: true,
    handleUnauthorized: true,
  });
}

export function listAdminPurchases({ pagina = 1, tamano = 20, estado } = {}, signal) {
  return apiRequest(`/admin/compras${buildQuery({ pagina, tamano, estado })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

// --- Reportes adicionales ---
export function getAdminRevenueReport({ fecha_desde, fecha_hasta, ruta_id, metodo } = {}, signal) {
  return apiRequest(
    `/admin/reportes/ingresos${buildQuery({ fecha_desde, fecha_hasta, ruta_id, metodo })}`,
    { method: 'GET', auth: true, handleUnauthorized: true, signal }
  );
}

export function getAdminCancellationsReport({ fecha_desde, fecha_hasta, ruta_id } = {}, signal) {
  return apiRequest(
    `/admin/reportes/cancelaciones-reembolsos${buildQuery({ fecha_desde, fecha_hasta, ruta_id })}`,
    { method: 'GET', auth: true, handleUnauthorized: true, signal }
  );
}

export function getAdminPunctualityReport({ fecha_desde, fecha_hasta, ruta_id } = {}, signal) {
  return apiRequest(
    `/admin/reportes/puntualidad${buildQuery({ fecha_desde, fecha_hasta, ruta_id })}`,
    { method: 'GET', auth: true, handleUnauthorized: true, signal }
  );
}

// --- Gobernanza N2: Usuarios, Parametros, Politica, Auditoria y Conciliacion ---
export function listAdminUsers({ pagina = 1, tamano = 30, rol, estado, q } = {}, signal) {
  return apiRequest(`/admin/usuarios${buildQuery({ pagina, tamano, rol, estado, q })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function createAdminUser(payload) {
  return apiRequest('/admin/usuarios', {
    method: 'POST',
    body: payload,
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminUserState(usuarioId, estado) {
  return apiRequest(`/admin/usuarios/${Number(usuarioId)}/estado`, {
    method: 'PATCH',
    body: { estado },
    auth: true,
    handleUnauthorized: true,
  });
}

export function listAdminParams(signal) {
  return apiRequest('/admin/parametros', {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function updateAdminParam(clave, valor) {
  return apiRequest(`/admin/parametros/${encodeURIComponent(clave)}`, {
    method: 'PATCH',
    body: { valor: valor === '' ? null : String(valor) },
    auth: true,
    handleUnauthorized: true,
  });
}

export function getAdminRefundPolicy(signal) {
  return apiRequest('/admin/politica-reembolso', {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function listAdminAudit(
  { pagina = 1, tamano = 30, entidad, actor_tipo, accion } = {},
  signal
) {
  return apiRequest(
    `/admin/auditoria${buildQuery({ pagina, tamano, entidad, actor_tipo, accion })}`,
    { method: 'GET', auth: true, handleUnauthorized: true, signal }
  );
}

export function getAdminReconciliation(signal) {
  return apiRequest('/admin/conciliacion', {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}
