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
