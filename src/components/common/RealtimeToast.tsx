import React, { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useRealtimeStream, type RealtimeEventPayload } from '@/lib/useRealtimeStream';
import { Radio, RefreshCw, X, Zap } from 'lucide-react';

const DESCRIPCION_EVENTO: Record<string, string> = {
  gol: 'Nuevo gol registrado en vivo',
  marcador: 'Marcador actualizado en tiempo real',
  clip: 'Nuevo clip de video listo para reproducir',
  reserva: 'Actualización en el estado de tu reserva',
  pago: 'Confirmación de pago recibida',
  camara: 'Cambio de estado en cámara de cancha',
};

export const RealtimeToast: React.FC = () => {
  const { estaAutenticado } = useAuth();
  const [avisoVisible, setAvisoVisible] = useState<RealtimeEventPayload | null>(null);

  const { estado, reconectar } = useRealtimeStream({
    enabled: estaAutenticado,
    onEvent: (ev) => {
      setAvisoVisible(ev);
    },
  });

  useEffect(() => {
    if (!avisoVisible) return;
    const timer = setTimeout(() => setAvisoVisible(null), 6000);
    return () => clearTimeout(timer);
  }, [avisoVisible]);

  if (!estaAutenticado) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2 max-w-[calc(100vw-2rem)]">
      {avisoVisible && (
        <div
          role="status"
          className="bg-navy-950 text-white border border-turf-500/40 rounded-xl shadow-xl px-3.5 py-2.5 flex items-center gap-3 text-xs animate-in fade-in slide-in-from-bottom-2"
        >
          <div className="p-1.5 rounded-lg bg-turf-500/20 text-turf-400 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-white uppercase tracking-wider text-[10px]">
              Evento en vivo • {avisoVisible.tipo}
            </p>
            <p className="text-slate-300 truncate">
              {DESCRIPCION_EVENTO[avisoVisible.tipo] || 'Actualización en tiempo real'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAvisoVisible(null)}
            className="text-slate-400 hover:text-white p-1"
            aria-label="Cerrar aviso en vivo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {estado === 'reconectando' && (
        <button
          type="button"
          onClick={reconectar}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-bold shadow-sm hover:bg-amber-100 transition"
        >
          <RefreshCw className="w-3 h-3 animate-spin" />
          <span>Reconectando tiempo real...</span>
        </button>
      )}

      {estado === 'conectado' && (
        <div
          title="Canal SSE en tiempo real conectado"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 text-slate-600 text-[10px] font-semibold shadow-sm"
        >
          <Radio className="w-3 h-3 text-turf-600" />
          <span>En vivo</span>
        </div>
      )}
    </div>
  );
};
