import { describe, expect, it } from 'vitest';
import { buildPrintableTicketHtml } from '../utils/printTicket';

describe('buildPrintableTicketHtml', () => {
  it('genera pasabordo limpio con QR incrustado y escapa caracteres peligrosos', () => {
    const html = buildPrintableTicketHtml(
      {
        codigo: 'VIA-2026-0099',
        estado: 'emitido',
        ruta_nombre: 'Barranquilla → Cartagena',
        pasajero_nombre: 'Ana <script>alert(1)</script>',
        pasajero_tipo_documento: 'CC',
        pasajero_numero_documento: '1000200300',
        silla_numero: '7',
        precio: 38000,
        salida_programada: '2026-12-08T14:00:00Z',
        llegada_estimada: '2026-12-08T16:30:00Z',
        paradas: [{ orden: 1, nombre: 'Luruaco', tipo: 'intermedia', minutos_desde_origen: 65 }],
      },
      'data:image/png;base64,iVBORw0KGgo='
    );

    expect(html).toContain('VIA-2026-0099');
    expect(html).toContain('Barranquilla → Cartagena');
    expect(html).toContain('data:image/png;base64,iVBORw0KGgo=');
    expect(html).toContain('Luruaco');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
