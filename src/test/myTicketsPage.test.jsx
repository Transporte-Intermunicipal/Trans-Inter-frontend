import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyTicketsPage } from '../pages/pasajero/MyTicketsPage';
import { useAuthStore } from '../store/authStore';

vi.mock('../api/reservas', () => ({
  getPublicRefundPolicy: vi.fn(),
}));

vi.mock('../api/tiquetes', () => ({
  listMyTickets: vi.fn(),
  getTicketDetail: vi.fn(),
  fetchTicketQrBlobUrl: vi.fn(),
  previewTicketCancellation: vi.fn(),
  cancelMyTicket: vi.fn(),
}));

import { getPublicRefundPolicy } from '../api/reservas';
import {
  cancelMyTicket,
  fetchTicketQrBlobUrl,
  getTicketDetail,
  listMyTickets,
  previewTicketCancellation,
} from '../api/tiquetes';

describe('MyTicketsPage UX', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    if (typeof HTMLDialogElement !== 'undefined') {
      HTMLDialogElement.prototype.showModal = function showModalMock() {
        this.setAttribute('open', '');
      };
      HTMLDialogElement.prototype.close = function closeMock() {
        this.removeAttribute('open');
      };
    }

    useAuthStore.setState({
      isAuthenticated: true,
      token: 'tok-pass',
      user: { id: 9, nombre: 'Carlos Mendez', rol: 'pasajero', correo: 'c@demo.com' },
    });

    getPublicRefundPolicy.mockResolvedValue({
      rangos: [
        { minutos_minimos: 1440, porcentaje: 90 },
        { minutos_minimos: 120, porcentaje: 50 },
        { minutos_minimos: 0, porcentaje: 0 },
      ],
    });

    listMyTickets.mockResolvedValue({
      total: 1,
      items: [
        {
          id: 77,
          codigo: 'VIA-2026-0077',
          origen_ciudad: 'Bogotá',
          destino_ciudad: 'Medellín',
          pasajero_nombre: 'Carlos Mendez',
          pasajero_tipo_documento: 'CC',
          pasajero_numero_documento: '101010',
          silla_numero: '12',
          salida_programada: '2026-12-09T15:00:00Z',
          creado_en: new Date(Date.now() - 95 * 60000).toISOString(),
          estado: 'emitido',
          precio: 100000,
        },
      ],
    });

    getTicketDetail.mockResolvedValue({
      id: 77,
      codigo: 'VIA-2026-0077',
      ruta_nombre: 'Bogotá → Medellín',
      pasajero_nombre: 'Carlos Mendez',
      silla_numero: '12',
      estado: 'emitido',
      salida_programada: '2026-12-09T15:00:00Z',
      llegada_estimada: '2026-12-09T23:30:00Z',
      paradas: [],
    });
    fetchTicketQrBlobUrl.mockResolvedValue('');
    previewTicketCancellation.mockResolvedValue({
      tiquete_id: 77,
      precio_pagado: 100000,
      minutos_antelacion: 1800,
      regla_aplicada: 'anticipada_24h',
      porcentaje_reembolso: 90,
      valor_reembolso: 90000,
      advertencia_sin_reembolso: false,
    });
    cancelMyTicket.mockResolvedValue({
      tiquete_id: 77,
      porcentaje_reembolso: 90,
      valor_reembolso: 90000,
    });
  });

  it('muestra política al lado, la oculta al seleccionar un tiquete y confirma cancelación en modal', async () => {
    render(
      <MemoryRouter>
        <MyTicketsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Política completa de reembolso')).toBeInTheDocument();
    expect(screen.getByText(/24 horas o más antes de la salida/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver pasabordo / QR' }));

    await waitFor(() => {
      expect(screen.queryByText('Política completa de reembolso')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(await screen.findByText('Política completa de reembolso')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar tiquete' }));

    expect(await screen.findByText('¿Deseas cancelar este tiquete?')).toBeInTheDocument();
    expect(screen.getByText('Tiempo transcurrido desde la compra')).toBeInTheDocument();
    expect(screen.getByText('1 h 35 min')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText(/90\.000/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancelar tiquete' });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);

    await waitFor(() => {
      expect(cancelMyTicket).toHaveBeenCalledWith(77);
    });
  });
});
