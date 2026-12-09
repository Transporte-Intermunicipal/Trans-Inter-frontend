import { apiBlobRequest, apiRequest } from './client';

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

export function listMyTickets({ pagina = 1, tamano = 20, estado, viaje_id } = {}, signal) {
  return apiRequest(`/mis-tiquetes${buildQuery({ pagina, tamano, estado, viaje_id })}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getTicketDetail(tiqueteId, signal) {
  return apiRequest(`/tiquetes/${Number(tiqueteId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export async function fetchTicketQrBlobUrl(tiqueteId, signal) {
  const blob = await apiBlobRequest(`/tiquetes/${Number(tiqueteId)}/qr`, { signal });
  return URL.createObjectURL(blob);
}

export function previewTicketCancellation(tiqueteId, signal) {
  return apiRequest(`/tiquetes/${Number(tiqueteId)}/cancelacion/preview`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function cancelMyTicket(tiqueteId) {
  return apiRequest(`/tiquetes/${Number(tiqueteId)}/cancelar`, {
    method: 'POST',
    body: { confirmado: true },
    auth: true,
    handleUnauthorized: true,
  });
}
