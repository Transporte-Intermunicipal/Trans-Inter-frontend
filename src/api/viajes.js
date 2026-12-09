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

export function listPublicTerminals({ pagina = 1, tamano = 50, ciudad, q } = {}, signal) {
  return apiRequest(`/terminales${buildQuery({ pagina, tamano, ciudad, q })}`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function listPublicRoutes({ pagina = 1, tamano = 50, origen_id, destino_id } = {}, signal) {
  return apiRequest(`/rutas${buildQuery({ pagina, tamano, origen_id, destino_id })}`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function listPublicOrigins(signal) {
  return apiRequest('/rutas/origenes', {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function listPublicDestinations(origen_id, signal) {
  return apiRequest(`/rutas/destinos${buildQuery({ origen_id })}`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function getPublicRouteDetail(rutaId, signal) {
  return apiRequest(`/rutas/${Number(rutaId)}`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function searchPublicTrips({ origen_id, destino_id, fecha, pagina = 1, tamano = 20 }, signal) {
  return apiRequest(
    `/viajes${buildQuery({ origen_id, destino_id, fecha, pagina, tamano })}`,
    {
      method: 'GET',
      auth: false,
      handleUnauthorized: false,
      signal,
    }
  );
}

export function getPublicTripDetail(viajeId, signal) {
  return apiRequest(`/viajes/${Number(viajeId)}`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function getPublicSeatMap(viajeId, signal) {
  return apiRequest(`/viajes/${Number(viajeId)}/sillas`, {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}

export function listOperationTrips(
  { estado, fecha, terminal_origen_id, pagina = 1, tamano = 50 } = {},
  signal
) {
  return apiRequest(
    `/operacion/viajes${buildQuery({ estado, fecha, terminal_origen_id, pagina, tamano })}`,
    {
      method: 'GET',
      auth: true,
      handleUnauthorized: true,
      signal,
    }
  );
}

export function listAdminTrips(
  { estado, ruta_id, bus_id, conductor_id, fecha_desde, fecha_hasta, pagina = 1, tamano = 50 } = {},
  signal
) {
  return apiRequest(
    `/admin/viajes${buildQuery({
      estado,
      ruta_id,
      bus_id,
      conductor_id,
      fecha_desde,
      fecha_hasta,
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
