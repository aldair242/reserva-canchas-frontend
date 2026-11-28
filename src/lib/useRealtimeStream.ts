import { useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { generarTicket } from '@/api/endpoints';
import { getApiBaseUrl } from '@/lib/api-client';

export type RealtimeEventType = 'gol' | 'marcador' | 'clip' | 'reserva' | 'pago' | 'camara';

export interface RealtimeEventPayload {
  tipo: RealtimeEventType;
  datos: Record<string, unknown>;
  recibidoEn: string;
}

export type RealtimeStatus = 'conectando' | 'conectado' | 'reconectando' | 'desconectado';

interface UseRealtimeStreamOptions {
  enabled?: boolean;
  onEvent?: (evento: RealtimeEventPayload) => void;
}

const EVENTOS_SSE: RealtimeEventType[] = [
  'gol',
  'marcador',
  'clip',
  'reserva',
  'pago',
  'camara',
];

export function useRealtimeStream(options: UseRealtimeStreamOptions = {}) {
  const { enabled = true, onEvent } = options;
  const queryClient = useQueryClient();

  const [estado, setEstado] = useState<RealtimeStatus>(enabled ? 'conectando' : 'desconectado');
  const [ultimoEvento, setUltimoEvento] = useState<RealtimeEventPayload | null>(null);
  const [intentosReconexion, setIntentosReconexion] = useState<number>(0);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef<boolean>(true);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const limpiar = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  const invalidarQueriesPorEvento = useCallback(
    (tipo: RealtimeEventType) => {
      if (tipo === 'gol' || tipo === 'marcador' || tipo === 'clip') {
        queryClient.invalidateQueries({ queryKey: ['/api/partidos'] });
        queryClient.invalidateQueries({ queryKey: ['/api/rankings'] });
      } else if (tipo === 'reserva' || tipo === 'pago') {
        queryClient.invalidateQueries({ queryKey: ['/api/reservas/mis'] });
        queryClient.invalidateQueries({ queryKey: ['/api/sedes'] });
      } else if (tipo === 'camara') {
        queryClient.invalidateQueries({ queryKey: ['/api/sensores/camaras/estado-dispositivo'] });
        queryClient.invalidateQueries({ queryKey: ['/api/canchas'] });
      }
    },
    [queryClient]
  );

  const conectar = useCallback(async () => {
    if (!mountedRef.current || !enabled) return;

    limpiar();
    setEstado((prev) => (prev === 'reconectando' ? 'reconectando' : 'conectando'));

    try {
      const ticketResp = await generarTicket({ purpose: 'sse_stream', ttlSeconds: 60 });
      const ticket = typeof ticketResp?.ticket === 'string' ? ticketResp.ticket : '';
      if (!ticket || !mountedRef.current) {
        throw new Error('Ticket SSE vacío');
      }

      const url = `${getApiBaseUrl()}/api/realtime/stream?ticket=${encodeURIComponent(ticket)}`;
      const es = new EventSource(url);
      eventSourceRef.current = es;

      es.onopen = () => {
        if (!mountedRef.current) return;
        setEstado('conectado');
      };

      EVENTOS_SSE.forEach((tipo) => {
        es.addEventListener(tipo, (event: MessageEvent) => {
          if (!mountedRef.current) return;
          let parsed: Record<string, unknown> = {};
          try {
            parsed = event.data ? JSON.parse(event.data) : {};
          } catch {
            parsed = { raw: event.data };
          }
          const payload: RealtimeEventPayload = {
            tipo,
            datos: parsed,
            recibidoEn: new Date().toISOString(),
          };
          setUltimoEvento(payload);
          invalidarQueriesPorEvento(tipo);
          onEventRef.current?.(payload);
        });
      });

      es.onerror = () => {
        if (!mountedRef.current) return;
        es.close();
        eventSourceRef.current = null;
        setEstado('reconectando');
        setIntentosReconexion((prev) => prev + 1);
        reconnectTimerRef.current = setTimeout(() => {
          conectar();
        }, 3500);
      };
    } catch {
      if (!mountedRef.current) return;
      setEstado('reconectando');
      setIntentosReconexion((prev) => prev + 1);
      reconnectTimerRef.current = setTimeout(() => {
        conectar();
      }, 5000);
    }
  }, [enabled, invalidarQueriesPorEvento, limpiar]);

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      conectar();
    } else {
      limpiar();
      setEstado('desconectado');
    }
    return () => {
      mountedRef.current = false;
      limpiar();
    };
  }, [enabled, conectar, limpiar]);

  return {
    estado,
    ultimoEvento,
    intentosReconexion,
    reconectar: conectar,
  };
}
