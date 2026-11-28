import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useRealtimeStream } from './useRealtimeStream';
import * as endpoints from '@/api/endpoints';

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  listeners: Record<string, ((e: MessageEvent) => void)[]> = {};
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, cb: (e: MessageEvent) => void) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(cb);
  }

  emit(type: string, data: unknown) {
    const event = { data: JSON.stringify(data) } as MessageEvent;
    (this.listeners[type] || []).forEach((cb) => cb(event));
  }

  close() {
    this.closed = true;
  }
}

describe('useRealtimeStream', () => {
  const originalEventSource = globalThis.EventSource;

  beforeEach(() => {
    MockEventSource.instances = [];
    (globalThis as unknown as { EventSource: typeof EventSource }).EventSource =
      MockEventSource as unknown as typeof EventSource;
  });

  afterEach(() => {
    (globalThis as unknown as { EventSource: typeof EventSource }).EventSource = originalEventSource;
    vi.restoreAllMocks();
  });

  it('solicita ticket efímero, conecta SSE y recibe eventos de gol', async () => {
    vi.spyOn(endpoints, 'generarTicket').mockResolvedValue({
      ticket: 'sse-ticket-abc',
      purpose: 'sse_stream',
      ttlSeconds: 60,
    } as never);

    const qc = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    const onEvent = vi.fn();
    const { result } = renderHook(() => useRealtimeStream({ enabled: true, onEvent }), {
      wrapper,
    });

    await waitFor(() => {
      expect(MockEventSource.instances.length).toBe(1);
    });

    expect(MockEventSource.instances[0].url).toContain('/api/realtime/stream?ticket=sse-ticket-abc');

    act(() => {
      MockEventSource.instances[0].onopen?.();
    });
    expect(result.current.estado).toBe('conectado');

    act(() => {
      MockEventSource.instances[0].emit('gol', { partidoId: 7, equipo: 'A' });
    });

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(result.current.ultimoEvento?.tipo).toBe('gol');
    expect(result.current.ultimoEvento?.datos).toEqual({ partidoId: 7, equipo: 'A' });
  });
});
