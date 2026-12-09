import { addDaysBogotaISO, toBogotaDayISO } from '../utils/fechasBogota';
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

export async function searchPublicTripsAllDates(
  { origen_id, destino_id, startDate, days = 15 },
  signal
) {
  const baseDay = startDate || toBogotaDayISO(new Date());
  const dates = Array.from({ length: days }, (_, idx) => addDaysBogotaISO(baseDay, idx));
  const settled = await Promise.allSettled(
    dates.map((fecha) =>
      searchPublicTrips({ origen_id, destino_id, fecha, pagina: 1, tamano: 30 }, signal)
    )
  );
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const byId = new Map();
  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value?.items || []) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }
  const items = Array.from(byId.values()).sort(
    (a, b) => new Date(a.salida_programada).getTime() - new Date(b.salida_programada).getTime()
  );
  return { items, total: items.length };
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

export function startOperationTrip(viajeId) {
  return apiRequest(`/operacion/viajes/${Number(viajeId)}/iniciar`, {
    method: 'POST',
    auth: true,
    handleUnauthorized: true,
  });
}

export function finishOperationTrip(viajeId) {
  return apiRequest(`/operacion/viajes/${Number(viajeId)}/finalizar`, {
    method: 'POST',
    auth: true,
    handleUnauthorized: true,
  });
}

export function validateBoardingCode(codigo) {
  return apiRequest('/operacion/abordaje/validar', {
    method: 'POST',
    body: { codigo: String(codigo ?? '').trim() },
    auth: true,
    handleUnauthorized: true,
  });
}

export function listTripBoardingManifest(
  viajeId,
  { pagina = 1, tamano = 50, estado, q } = {},
  signal
) {
  return apiRequest(
    `/operacion/viajes/${Number(viajeId)}/tiquetes${buildQuery({ pagina, tamano, estado, q })}`,
    {
      method: 'GET',
      auth: true,
      handleUnauthorized: true,
      signal,
    }
  );
}

export function getAdminTripDetail(viajeId, signal) {
  return apiRequest(`/admin/viajes/${Number(viajeId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function createAdminTrip({ ruta_id, bus_id, conductor_id, salida_programada, llegada_estimada }) {
  const body = {
    ruta_id: Number(ruta_id),
    bus_id: Number(bus_id),
    conductor_id: Number(conductor_id),
    salida_programada,
  };
  if (llegada_estimada) body.llegada_estimada = llegada_estimada;
  return apiRequest('/admin/viajes', {
    method: 'POST',
    body,
    auth: true,
    handleUnauthorized: true,
  });
}

export function rescheduleAdminTrip(viajeId, { salida_nueva, llegada_estimada_nueva, motivo }) {
  const body = {
    salida_nueva,
    motivo: String(motivo ?? '').trim(),
  };
  if (llegada_estimada_nueva) body.llegada_estimada_nueva = llegada_estimada_nueva;
  return apiRequest(`/admin/viajes/${Number(viajeId)}/reprogramar`, {
    method: 'POST',
    body,
    auth: true,
    handleUnauthorized: true,
  });
}

export function changeAdminTripConductor(viajeId, conductor_id) {
  return apiRequest(`/admin/viajes/${Number(viajeId)}/conductor`, {
    method: 'PATCH',
    body: { conductor_id: Number(conductor_id) },
    auth: true,
    handleUnauthorized: true,
  });
}

export function cancelAdminTrip(viajeId, motivo) {
  return apiRequest(`/admin/viajes/${Number(viajeId)}/cancelar`, {
    method: 'POST',
    body: { motivo: String(motivo ?? '').trim() },
    auth: true,
    handleUnauthorized: true,
  });
}

export function listAdminTripReschedules(viajeId, signal) {
  return apiRequest(`/admin/viajes/${Number(viajeId)}/reprogramaciones`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}
