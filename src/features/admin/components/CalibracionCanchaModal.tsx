import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  useObtenerCalibracion,
  useCalibrarPantalla,
  useGenerarTicketStream,
} from '@/api/endpoints';
import { getDetectorBaseUrl } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/error-utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  Crosshair,
  Eye,
  Save,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Camera,
  RefreshCw,
} from 'lucide-react';

interface CalibracionCanchaModalProps {
  isOpen: boolean;
  onClose: () => void;
  canchaId: number;
  canchaNombre?: string;
  camaraId: number;
}

type ModoDibujo = 'ESQUINAS' | 'ARCO_A' | 'ARCO_B';
type Punto = [number, number];

const RECTIFIED_WIDTH = 960;
const RECTIFIED_HEIGHT = 540;

export const CalibracionCanchaModal: React.FC<CalibracionCanchaModalProps> = ({
  isOpen,
  onClose,
  canchaId,
  canchaNombre,
  camaraId,
}) => {
  const [modo, setModo] = useState<ModoDibujo>('ESQUINAS');
  const [screenCorners, setScreenCorners] = useState<Punto[]>([]);
  const [goalA, setGoalA] = useState<Punto[]>([]);
  const [goalB, setGoalB] = useState<Punto[]>([]);
  const [ballConfidence, setBallConfidence] = useState<number>(0.35);

  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mostrandoPreview, setMostrandoPreview] = useState<boolean>(false);
  const [dimensionesImg, setDimensionesImg] = useState<{ w: number; h: number }>({
    w: 640,
    h: 480,
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exitoMsg, setExitoMsg] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);

  const { data: calibracionActual, refetch: refetchCalibracion } = useObtenerCalibracion(canchaId, {
    query: { enabled: isOpen && canchaId > 0 },
  });

  const generarTicketMutation = useGenerarTicketStream();
  const calibrarMutation = useCalibrarPantalla();

  // Sincronizar calibración existente desde el backend
  useEffect(() => {
    if (!calibracionActual) return;
    if (Array.isArray(calibracionActual.screen_corners)) {
      setScreenCorners(calibracionActual.screen_corners as Punto[]);
    }
    if (Array.isArray(calibracionActual.goal_a)) {
      setGoalA(calibracionActual.goal_a as Punto[]);
    }
    if (Array.isArray(calibracionActual.goal_b)) {
      setGoalB(calibracionActual.goal_b as Punto[]);
    }
    if (typeof calibracionActual.ball_confidence === 'number') {
      setBallConfidence(calibracionActual.ball_confidence);
    }
  }, [calibracionActual]);

  const cargarSnapshot = useCallback(async () => {
    if (!camaraId) return;
    setErrorMsg(null);
    try {
      const resp = await generarTicketMutation.mutateAsync({
        camaraId,
        params: { purpose: 'live_stream', ttlSeconds: 60 },
      });
      const ticket = typeof resp?.ticket === 'string' ? resp.ticket : '';
      if (!ticket) {
        setErrorMsg('No se pudo obtener ticket para capturar imagen.');
        return;
      }
      setMostrandoPreview(false);
      setPreviewUrl(null);
      setSnapshotUrl(
        `${getDetectorBaseUrl()}/preview/snapshot?ticket=${encodeURIComponent(ticket)}&_t=${Date.now()}`
      );
    } catch (err) {
      setErrorMsg(
        getApiErrorMessage(
          err,
          'No se pudo obtener captura de la cámara. Verifica que el detector y la cámara estén conectados.'
        )
      );
    }
  }, [camaraId, generarTicketMutation]);

  useEffect(() => {
    if (isOpen && camaraId) {
      cargarSnapshot();
    } else if (!isOpen) {
      setSnapshotUrl(null);
      setPreviewUrl(null);
      setErrorMsg(null);
      setExitoMsg(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, camaraId]);

  const handleImageClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (mostrandoPreview) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    // Para esquinas usamos coordenadas de la imagen original; para arcos usamos 960x540 (o la escala correspondiente)
    const refW = modo === 'ESQUINAS' ? dimensionesImg.w : RECTIFIED_WIDTH;
    const refH = modo === 'ESQUINAS' ? dimensionesImg.h : RECTIFIED_HEIGHT;

    const x = Math.round(relX * refW);
    const y = Math.round(relY * refH);

    if (modo === 'ESQUINAS') {
      if (screenCorners.length >= 4) {
        setScreenCorners([[x, y]]);
      } else {
        setScreenCorners([...screenCorners, [x, y]]);
      }
    } else if (modo === 'ARCO_A') {
      if (goalA.length >= 4) {
        setGoalA([[x, y]]);
      } else {
        setGoalA([...goalA, [x, y]]);
      }
    } else if (modo === 'ARCO_B') {
      if (goalB.length >= 4) {
        setGoalB([[x, y]]);
      } else {
        setGoalB([...goalB, [x, y]]);
      }
    }
  };

  const handleGuardar = async () => {
    setErrorMsg(null);
    setExitoMsg(null);

    try {
      await calibrarMutation.mutateAsync({
        canchaId,
        data: {
          screen_corners: screenCorners.length === 4 ? screenCorners : undefined,
          goal_a: goalA.length >= 3 ? goalA : undefined,
          goal_b: goalB.length >= 3 ? goalB : undefined,
          ball_confidence: ballConfidence,
        } as never,
      });
      setExitoMsg('Calibración guardada y aplicada correctamente en el detector.');
      refetchCalibracion();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo guardar la calibración.'));
    }
  };

  const handleVistaPrevia = async () => {
    setErrorMsg(null);
    setExitoMsg(null);
    try {
      // Guardamos primero para que el detector dibuje los polígonos actuales
      await calibrarMutation.mutateAsync({
        canchaId,
        data: {
          screen_corners: screenCorners.length === 4 ? screenCorners : undefined,
          goal_a: goalA.length >= 3 ? goalA : undefined,
          goal_b: goalB.length >= 3 ? goalB : undefined,
          ball_confidence: ballConfidence,
        } as never,
      });
      const resp = await generarTicketMutation.mutateAsync({
        camaraId,
        params: { purpose: 'live_stream', ttlSeconds: 60 },
      });
      const ticket = typeof resp?.ticket === 'string' ? resp.ticket : '';
      if (!ticket) {
        setErrorMsg('No se pudo obtener ticket para la vista previa.');
        return;
      }
      setMostrandoPreview(true);
      setPreviewUrl(
        `${getDetectorBaseUrl()}/calibration/${canchaId}/preview?ticket=${encodeURIComponent(ticket)}&_p=${Date.now()}`
      );
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo generar la vista previa rectificada.'));
    }
  };

  const limpiarModoActual = () => {
    if (modo === 'ESQUINAS') setScreenCorners([]);
    if (modo === 'ARCO_A') setGoalA([]);
    if (modo === 'ARCO_B') setGoalB([]);
  };

  const svgViewBox =
    modo === 'ESQUINAS'
      ? `0 0 ${dimensionesImg.w} ${dimensionesImg.h}`
      : `0 0 ${RECTIFIED_WIDTH} ${RECTIFIED_HEIGHT}`;

  const toPointsAttr = (pts: Punto[]) => pts.map((p) => `${p[0]},${p[1]}`).join(' ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Calibración Visual • ${canchaNombre || `Cancha #${canchaId}`}`}
      description="Marca las 4 esquinas de la pantalla del celular y define las zonas de Arco A y Arco B."
      size="lg"
    >
      <div className="space-y-4">
        {/* Selector de Modo */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={modo === 'ESQUINAS' && !mostrandoPreview ? 'primary' : 'outline'}
              onClick={() => {
                setMostrandoPreview(false);
                setModo('ESQUINAS');
              }}
            >
              1. Pantalla ({screenCorners.length}/4)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modo === 'ARCO_A' && !mostrandoPreview ? 'primary' : 'outline'}
              onClick={() => {
                setMostrandoPreview(false);
                setModo('ARCO_A');
              }}
            >
              2. Arco A ({goalA.length}/4)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modo === 'ARCO_B' && !mostrandoPreview ? 'primary' : 'outline'}
              onClick={() => {
                setMostrandoPreview(false);
                setModo('ARCO_B');
              }}
            >
              3. Arco B ({goalB.length}/4)
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={limpiarModoActual}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Limpiar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={cargarSnapshot}
              isLoading={generarTicketMutation.isPending}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Nueva captura
            </Button>
          </div>
        </div>

        {/* Ayuda contextual */}
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-turf-600 shrink-0" />
          <span>
            {mostrandoPreview
              ? 'Vista previa rectificada generada por OpenCV. Haz clic en cualquier pestaña (1, 2 o 3) para seguir editando.'
              : modo === 'ESQUINAS'
              ? 'Haz clic en las 4 esquinas del celular en orden: Superior Izquierda, Superior Derecha, Inferior Derecha, Inferior Izquierda.'
              : modo === 'ARCO_A'
              ? 'Haz clic en 4 puntos para delimitar la zona del Arco A (Equipo A).'
              : 'Haz clic en 4 puntos para delimitar la zona del Arco B (Equipo B).'}
          </span>
        </div>

        {/* Lienzo Interactivo */}
        <div className="relative w-full aspect-video bg-navy-950 rounded-xl overflow-hidden border border-slate-300 flex items-center justify-center">
          {(mostrandoPreview ? previewUrl : snapshotUrl) ? (
            <>
              <img
                ref={imgRef}
                src={(mostrandoPreview ? previewUrl : snapshotUrl) || ''}
                alt="Captura de calibración"
                onLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth > 0 && target.naturalHeight > 0 && !mostrandoPreview) {
                    setDimensionesImg({ w: target.naturalWidth, h: target.naturalHeight });
                  }
                }}
                onError={() =>
                  setErrorMsg(
                    'No se pudo cargar la imagen de la cámara. Verifica que el detector Python esté activo y la cámara conectada.'
                  )
                }
                className="w-full h-full object-contain select-none"
              />

              {!mostrandoPreview && (
                <svg
                  viewBox={svgViewBox}
                  preserveAspectRatio="none"
                  onClick={handleImageClick}
                  className="absolute inset-0 w-full h-full cursor-crosshair"
                >
                  {/* Polígono Pantalla */}
                  {modo === 'ESQUINAS' && screenCorners.length > 0 && (
                    <>
                      {screenCorners.length >= 2 && (
                        <polygon
                          points={toPointsAttr(screenCorners)}
                          fill="rgba(56, 189, 248, 0.2)"
                          stroke="#38bdf8"
                          strokeWidth="3"
                        />
                      )}
                      {screenCorners.map((pt, idx) => (
                        <g key={`sc-${idx}`}>
                          <circle cx={pt[0]} cy={pt[1]} r="8" fill="#0284c7" stroke="#fff" strokeWidth="2" />
                          <text
                            x={pt[0]}
                            y={pt[1] + 4}
                            textAnchor="middle"
                            fill="#fff"
                            fontSize="10"
                            fontWeight="bold"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      ))}
                    </>
                  )}

                  {/* Polígono Arco A */}
                  {modo !== 'ESQUINAS' && goalA.length > 0 && (
                    <>
                      <polygon
                        points={toPointsAttr(goalA)}
                        fill="rgba(34, 197, 94, 0.25)"
                        stroke="#22c55e"
                        strokeWidth="3"
                      />
                      {goalA.map((pt, idx) => (
                        <circle
                          key={`ga-${idx}`}
                          cx={pt[0]}
                          cy={pt[1]}
                          r="8"
                          fill="#16a34a"
                          stroke="#fff"
                          strokeWidth="2"
                        />
                      ))}
                    </>
                  )}

                  {/* Polígono Arco B */}
                  {modo !== 'ESQUINAS' && goalB.length > 0 && (
                    <>
                      <polygon
                        points={toPointsAttr(goalB)}
                        fill="rgba(245, 158, 11, 0.25)"
                        stroke="#f59e0b"
                        strokeWidth="3"
                      />
                      {goalB.map((pt, idx) => (
                        <circle
                          key={`gb-${idx}`}
                          cx={pt[0]}
                          cy={pt[1]}
                          r="8"
                          fill="#d97706"
                          stroke="#fff"
                          strokeWidth="2"
                        />
                      ))}
                    </>
                  )}
                </svg>
              )}
            </>
          ) : (
            <div className="text-center p-6 space-y-2 text-slate-400">
              <Camera className="w-10 h-10 mx-auto text-slate-600" />
              <p className="text-xs">Sin imagen cargada aún.</p>
            </div>
          )}
        </div>

        {/* Umbral de confianza YOLO */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <label className="text-xs font-bold text-slate-700 block">
              Umbral de confianza del balón (YOLOv8)
            </label>
            <p className="text-[11px] text-slate-500">
              Recomendado: 0.30 a 0.45 para balones en movimiento.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="0.1"
              max="0.9"
              step="0.05"
              value={ballConfidence}
              onChange={(e) => setBallConfidence(Number(e.target.value))}
              className="w-28 accent-turf-600"
            />
            <span className="text-xs font-bold text-navy-900 w-10 text-right">
              {ballConfidence.toFixed(2)}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {exitoMsg && (
          <div className="p-3 rounded-lg bg-turf-50 border border-turf-200 text-turf-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exitoMsg}</span>
          </div>
        )}

        {/* Acciones finales */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleVistaPrevia}
            isLoading={calibrarMutation.isPending || generarTicketMutation.isPending}
            icon={<Eye className="w-4 h-4" />}
          >
            Vista previa rectificada
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleGuardar}
            isLoading={calibrarMutation.isPending}
            icon={<Save className="w-4 h-4" />}
          >
            Guardar calibración
          </Button>
        </div>
      </div>
    </Modal>
  );
};
