import React, { useState, useCallback, useEffect } from 'react';
import { useGenerarTicketStream } from '@/api/endpoints';
import { getDetectorBaseUrl } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/error-utils';
import { Button } from '@/components/ui/Button';
import { Video, RefreshCw, AlertTriangle, Play, Square, ShieldCheck } from 'lucide-react';

interface CamaraLiveStreamProps {
  camaraId: number;
  codigoCamara?: string;
  autoStart?: boolean;
}

export const CamaraLiveStream: React.FC<CamaraLiveStreamProps> = ({
  camaraId,
  codigoCamara,
  autoStart = false,
}) => {
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [activo, setActivo] = useState<boolean>(autoStart);
  const [errorStream, setErrorStream] = useState<string | null>(null);
  const [intentos, setIntentos] = useState<number>(0);

  const generarTicketMutation = useGenerarTicketStream();

  const solicitarNuevoTicketYConectar = useCallback(async () => {
    setErrorStream(null);
    try {
      const resp = await generarTicketMutation.mutateAsync({
        camaraId,
        params: { purpose: 'live_stream', ttlSeconds: 60 },
      });
      const ticket = typeof resp?.ticket === 'string' ? resp.ticket : '';
      if (!ticket) {
        setErrorStream('El servidor no devolvió un ticket de streaming válido.');
        return;
      }
      const url = `${getDetectorBaseUrl()}/stream/live?ticket=${encodeURIComponent(ticket)}&_r=${Date.now()}`;
      setStreamUrl(url);
      setActivo(true);
    } catch (err) {
      setStreamUrl(null);
      setActivo(false);
      setErrorStream(
        getApiErrorMessage(
          err,
          'No se pudo obtener el ticket temporal de streaming. Verifica que el detector Python esté activo.'
        )
      );
    }
  }, [camaraId, generarTicketMutation]);

  useEffect(() => {
    if (autoStart) {
      solicitarNuevoTicketYConectar();
    }
    return () => {
      setStreamUrl(null);
    };
    // Solo al montar o cambiar de cámara si autoStart es true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camaraId, autoStart]);

  const handleDetener = () => {
    setActivo(false);
    setStreamUrl(null);
    setErrorStream(null);
  };

  const handleImageError = () => {
    setActivo(false);
    setStreamUrl(null);
    setErrorStream(
      'Se perdió la conexión con el flujo de video o el ticket expiró. Solicita un nuevo ticket al reconectar.'
    );
  };

  const handleReconectar = () => {
    setIntentos((prev) => prev + 1);
    solicitarNuevoTicketYConectar();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-navy-950 overflow-hidden shadow-sm">
      <div className="px-3.5 py-2.5 bg-navy-900 border-b border-navy-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Video className="w-4 h-4 text-turf-400 shrink-0" />
          <span className="text-xs font-bold text-white truncate">
            {codigoCamara ? `Vista en vivo: ${codigoCamara}` : `Cámara #${camaraId}`}
          </span>
          {activo && streamUrl && !errorStream && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-turf-500/20 text-turf-400 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-turf-400 animate-pulse" />
              EN VIVO
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!activo ? (
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={solicitarNuevoTicketYConectar}
              isLoading={generarTicketMutation.isPending}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              Ver en vivo
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleReconectar}
                isLoading={generarTicketMutation.isPending}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Reconectar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-slate-300 hover:text-white"
                onClick={handleDetener}
                icon={<Square className="w-3.5 h-3.5" />}
              >
                Detener
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="relative aspect-video bg-slate-950 flex items-center justify-center">
        {activo && streamUrl ? (
          <img
            key={`${streamUrl}-${intentos}`}
            src={streamUrl}
            alt={`Transmisión en vivo ${codigoCamara || camaraId}`}
            onError={handleImageError}
            className="w-full h-full object-contain"
          />
        ) : errorStream ? (
          <div className="p-5 text-center max-w-sm space-y-3">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-xs text-slate-200 leading-relaxed">{errorStream}</p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={handleReconectar}
              isLoading={generarTicketMutation.isPending}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Reconectar con ticket nuevo
            </Button>
          </div>
        ) : (
          <div className="p-6 text-center space-y-2">
            <Video className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">
              Transmisión detenida. Se solicitará un ticket temporal de un solo uso al iniciar.
            </p>
          </div>
        )}
      </div>

      <div className="px-3.5 py-2 bg-navy-900/90 border-t border-navy-800 flex items-center justify-between text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-turf-400" />
          Ticket efímero de un solo uso (TTL 60s)
        </span>
        {intentos > 0 && <span>Reconexiones: {intentos}</span>}
      </div>
    </div>
  );
};
