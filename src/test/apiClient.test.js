import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, configureApiAuth } from '../api/client';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('apiRequest client', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    configureApiAuth({
      getToken: () => null,
      onRefresh: () => Promise.resolve(null),
      onUnauthorized: () => {},
    });
  });

  it('envía Bearer token y retorna JSON cuando la respuesta es 200', async () => {
    configureApiAuth({ getToken: () => 'jwt-inicial' });
    fetch.mockResolvedValueOnce(jsonResponse({ ok: true }));

    const data = await apiRequest('/auth/me');
    expect(data).toEqual({ ok: true });

    const [, init] = fetch.mock.calls[0];
    expect(init.headers.get('Authorization')).toBe('Bearer jwt-inicial');
  });

  it('refresca el token una sola vez ante 401 y reintenta la solicitud', async () => {
    let activeToken = 'expirado';
    const onRefresh = vi.fn(async () => {
      activeToken = 'renovado';
      return 'renovado';
    });
    const onUnauthorized = vi.fn();

    configureApiAuth({
      getToken: () => activeToken,
      onRefresh,
      onUnauthorized,
    });

    fetch
      .mockResolvedValueOnce(jsonResponse({ detail: 'Token expirado' }, 401))
      .mockResolvedValueOnce(jsonResponse({ id: 42 }, 200));

    const res = await apiRequest('/reservas/mias');
    expect(res).toEqual({ id: 42 });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(fetch.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer renovado');
  });

  it('notifica sesión expirada cuando refresh falla y formatea errores 422', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({
      getToken: () => 'expirado',
      onRefresh: async () => null,
      onUnauthorized,
    });

    fetch.mockResolvedValueOnce(jsonResponse({ detail: 'No autenticado' }, 401));
    await expect(apiRequest('/tiquetes')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    fetch.mockResolvedValueOnce(
      jsonResponse(
        {
          detail: [
            { loc: ['body', 'correo'], msg: 'Value error, formato inválido' },
          ],
        },
        422
      )
    );

    await expect(apiRequest('/auth/login', { method: 'POST', auth: false })).rejects.toMatchObject({
      status: 422,
      detail: 'Correo electrónico: formato inválido',
    });
  });
});
