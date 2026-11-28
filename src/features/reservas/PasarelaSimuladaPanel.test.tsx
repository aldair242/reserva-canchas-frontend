import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PasarelaSimuladaPanel } from './components/PasarelaSimuladaPanel';
import type { ReservaResponse } from '@/api/model/reservaResponse';
import * as endpoints from '@/api/endpoints';

const mockReserva: ReservaResponse = {
  id: 21,
  codigo: 'RES-SIM-21',
  fecha: '2026-11-26',
  horaInicio: '19:00:00',
  horaFin: '20:00:00',
  precioTotal: 120.0,
  canchaNombre: 'Cancha Principal 7v7',
  estado: 'PENDIENTE',
};

const renderPanel = (onPagoExitoso = vi.fn()) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <PasarelaSimuladaPanel reserva={mockReserva} onPagoExitoso={onPagoExitoso} />
    </QueryClientProvider>
  );
};

describe('PasarelaSimuladaPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('muestra aviso obligatorio de pago simulado y tarjetas de prueba', () => {
    renderPanel();
    expect(screen.getByText(/Pago simulado: no ingreses datos reales/i)).toBeInTheDocument();
    expect(screen.getByText('Aprobada (4242)')).toBeInTheDocument();
    expect(screen.getByText('Sin fondos (0002)')).toBeInTheDocument();
    expect(screen.getByText('Expirada (0001)')).toBeInTheDocument();
    expect(screen.getByText('Procesando (9999)')).toBeInTheDocument();
  });

  it('procesa pago aprobado con 4242, muestra comprobante y nunca envía CVV', async () => {
    const user = userEvent.setup();
    const mutateAsyncMock = vi.fn().mockResolvedValue({
      ...mockReserva,
      estado: 'CONFIRMADA',
      pagada: true,
    });
    vi.spyOn(endpoints, 'usePagar').mockReturnValue({
      mutateAsync: mutateAsyncMock,
      isPending: false,
    } as never);

    const onPagoExitoso = vi.fn();
    renderPanel(onPagoExitoso);

    const cvvInput = screen.getByPlaceholderText('123');
    await user.type(cvvInput, '987');

    await user.click(screen.getByRole('button', { name: /Pagar S\/\. 120\.00/i }));

    await waitFor(() => {
      expect(screen.getByText('Pago Aprobado')).toBeInTheDocument();
    });

    expect(screen.getByText(/Comprobante de Operación Simulada/i)).toBeInTheDocument();

    const payloadEnviado = mutateAsyncMock.mock.calls[0][0].data;
    expect(payloadEnviado.ultimosCuatro).toBe('4242');
    expect(payloadEnviado.cvv).toBeUndefined();
    expect(payloadEnviado.numeroTarjeta).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onPagoExitoso).toHaveBeenCalledTimes(1);
  });

  it('muestra estado rechazado con motivo cuando el backend rechaza la tarjeta', async () => {
    const user = userEvent.setup();
    const mutateAsyncMock = vi.fn().mockRejectedValue({
      isAxiosError: true,
      response: { data: { message: 'Fondos insuficientes en tarjeta de prueba 0002' } },
    });
    vi.spyOn(endpoints, 'usePagar').mockReturnValue({
      mutateAsync: mutateAsyncMock,
      isPending: false,
    } as never);

    renderPanel();
    await user.click(screen.getByText('Sin fondos (0002)'));
    await user.click(screen.getByRole('button', { name: /Pagar S\/\. 120\.00/i }));

    await waitFor(() => {
      expect(screen.getByText('Pago Rechazado')).toBeInTheDocument();
    });
    expect(screen.getByText(/Fondos insuficientes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Intentar nuevamente/i })).toBeInTheDocument();
  });
});
