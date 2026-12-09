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

export function createReserva({ viaje_id, pasajeros }) {
  return apiRequest('/reservas', {
    method: 'POST',
    body: {
      viaje_id: Number(viaje_id),
      pasajeros: pasajeros.map((p) => ({
        silla_viaje_id: Number(p.silla_viaje_id),
        pasajero_nombre: String(p.pasajero_nombre ?? '').trim(),
        pasajero_tipo_documento: String(p.pasajero_tipo_documento ?? 'CC').trim().toUpperCase(),
        pasajero_numero_documento: String(p.pasajero_numero_documento ?? '')
          .trim()
          .toUpperCase()
          .replace(/\s+/g, ''),
      })),
    },
    auth: true,
    handleUnauthorized: true,
  });
}

export function getActiveReserva(signal) {
  return apiRequest('/reservas/activa', {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getReservaDetail(reservaId, signal) {
  return apiRequest(`/reservas/${Number(reservaId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function releaseReserva(reservaId) {
  return apiRequest(`/reservas/${Number(reservaId)}/liberar`, {
    method: 'POST',
    auth: true,
    handleUnauthorized: true,
  });
}

export function listMyPurchases({ pagina = 1, tamano = 20, estado } = {}, signal) {
  return apiRequest(`/mis-compras${buildQuery({ pagina, tamano, estado })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getMyPurchaseDetail(compraId, signal) {
  return apiRequest(`/mis-compras/${Number(compraId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getPublicRefundPolicy(signal) {
  return apiRequest('/politica-reembolso', {
    method: 'GET',
    auth: false,
    handleUnauthorized: false,
    signal,
  });
}
