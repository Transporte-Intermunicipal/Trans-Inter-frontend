import { apiRequest } from './client';

export function initiatePayment(compraId, { metodo }) {
  return apiRequest(`/compras/${Number(compraId)}/pagos`, {
    method: 'POST',
    body: { metodo },
    auth: true,
    handleUnauthorized: true,
  });
}

export function listPurchasePayments(compraId, signal) {
  return apiRequest(`/compras/${Number(compraId)}/pagos`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getPaymentDetail(pagoId, signal) {
  return apiRequest(`/pagos/${Number(pagoId)}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function getPaymentByReference(referencia, signal) {
  return apiRequest(`/pagos/por-referencia/${encodeURIComponent(String(referencia ?? '').trim())}`, {
    method: 'GET',
    auth: true,
    handleUnauthorized: true,
    signal,
  });
}

export function simulateGatewayPayment(referencia, { accion }) {
  return apiRequest(
    `/pagos/por-referencia/${encodeURIComponent(String(referencia ?? '').trim())}/simular`,
    {
      method: 'POST',
      body: { accion },
      auth: true,
      handleUnauthorized: true,
    }
  );
}

export function verifyPaymentStatus(pagoId) {
  return apiRequest(`/pagos/${Number(pagoId)}/verificar`, {
    method: 'POST',
    auth: true,
    handleUnauthorized: true,
  });
}
