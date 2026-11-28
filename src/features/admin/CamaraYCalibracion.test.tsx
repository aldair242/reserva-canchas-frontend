import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CamaraLiveStream } from './components/CamaraLiveStream';
import { CalibracionCanchaModal } from './components/CalibracionCanchaModal';
import * as endpoints from '@/api/endpoints';

const withQuery = (ui: React.ReactElement) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

describe('CamaraLiveStream y CalibracionCanchaModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('CamaraLiveStream pide ticket nuevo al iniciar y al reconectar', async () => {
    const user = userEvent.setup();
    const mutateAsyncMock = vi
      .fn()
      .mockResolvedValueOnce({ ticket: 'ticket-cam-1' })
      .mockResolvedValueOnce({ ticket: 'ticket-cam-2' });

    vi.spyOn(endpoints, 'useGenerarTicketStream').mockReturnValue({
      mutateAsync: mutateAsyncMock,
      isPending: false,
    } as never);

    withQuery(<CamaraLiveStream camaraId={3} codigoCamara="CAM-REAL-01" />);

    await user.click(screen.getByRole('button', { name: /Ver en vivo/i }));

    await waitFor(() => {
      const img = screen.getByAltText(/Transmisión en vivo/i) as HTMLImageElement;
      expect(img.src).toContain('/stream/live?ticket=ticket-cam-1');
    });

    await user.click(screen.getByRole('button', { name: /Reconectar/i }));

    await waitFor(() => {
      const img = screen.getByAltText(/Transmisión en vivo/i) as HTMLImageElement;
      expect(img.src).toContain('/stream/live?ticket=ticket-cam-2');
    });
    expect(mutateAsyncMock).toHaveBeenCalledTimes(2);
  });

  it('CalibracionCanchaModal guarda calibración en el backend', async () => {
    const user = userEvent.setup();
    vi.spyOn(endpoints, 'useObtenerCalibracion').mockReturnValue({
      data: {
        screen_corners: [
          [10, 10],
          [600, 10],
          [600, 400],
          [10, 400],
        ],
        goal_a: [
          [20, 100],
          [80, 100],
          [80, 300],
          [20, 300],
        ],
        goal_b: [
          [880, 100],
          [940, 100],
          [940, 300],
          [880, 300],
        ],
        ball_confidence: 0.4,
      },
      refetch: vi.fn(),
    } as never);

    vi.spyOn(endpoints, 'useGenerarTicketStream').mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ ticket: 'snap-ticket-1' }),
      isPending: false,
    } as never);

    const calibrarMock = vi.fn().mockResolvedValue({ message: 'OK' });
    vi.spyOn(endpoints, 'useCalibrarPantalla').mockReturnValue({
      mutateAsync: calibrarMock,
      isPending: false,
    } as never);

    withQuery(
      <CalibracionCanchaModal
        isOpen={true}
        onClose={vi.fn()}
        canchaId={5}
        canchaNombre="Cancha Central"
        camaraId={2}
      />
    );

    await user.click(screen.getByRole('button', { name: /Guardar calibración/i }));

    await waitFor(() => {
      expect(calibrarMock).toHaveBeenCalledWith({
        canchaId: 5,
        data: expect.objectContaining({
          ball_confidence: 0.4,
        }),
      });
    });
    expect(screen.getByText(/Calibración guardada/i)).toBeInTheDocument();
  });
});
