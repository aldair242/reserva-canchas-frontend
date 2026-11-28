import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePagar, useGenerarQrYape, useComprobarPagoYape } from '@/api/endpoints';
import type { ReservaResponse } from '@/api/model/reservaResponse';
import type { PagoRequestTipoPago } from '@/api/model/pagoRequestTipoPago';
import type { YapeQrResponse } from '@/api/model/yapeQrResponse';
import { Button } from '@/components/ui/Button';
import { getApiErrorMessage } from '@/lib/error-utils';
import {
  CreditCard,
  Smartphone,
  Landmark,
  Banknote,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  Receipt,
  RotateCcw,
  QrCode,
} from 'lucide-react';

interface PasarelaSimuladaPanelProps {
  reserva: ReservaResponse;
  onPagoExitoso: (reservaActualizada: ReservaResponse) => void;
  onCancelar?: () => void;
  textoBotonExito?: string;
}

type EstadoPasarela = 'formulario' | 'procesando' | 'aprobado' | 'rechazado';

interface TarjetaPrueba {
  terminacion: string;
  marca: 'VISA' | 'MASTERCARD';
  etiqueta: string;
  descripcion: string;
}

const TARJETAS_PRUEBA: TarjetaPrueba[] = [
  {
    terminacion: '4242',
    marca: 'VISA',
    etiqueta: 'Aprobada (4242)',
    descripcion: 'Pago instantáneo exitoso',
  },
  {
    terminacion: '0002',
    marca: 'VISA',
    etiqueta: 'Sin fondos (0002)',
    descripcion: 'Simula rechazo por saldo insuficiente',
  },
  {
    terminacion: '0001',
    marca: 'MASTERCARD',
    etiqueta: 'Expirada (0001)',
    descripcion: 'Simula rechazo por tarjeta vencida',
  },
  {
    terminacion: '9999',
    marca: 'VISA',
    etiqueta: 'Procesando (9999)',
    descripcion: 'Simula verificación con demora',
  },
];

export const PasarelaSimuladaPanel: React.FC<PasarelaSimuladaPanelProps> = ({
  reserva,
  onPagoExitoso,
  onCancelar,
  textoBotonExito = 'Continuar',
}) => {
  const [metodoPago, setMetodoPago] = useState<PagoRequestTipoPago>('TARJETA');
  const [estado, setEstado] = useState<EstadoPasarela>('formulario');

  // Datos visuales efímeros (nunca se persisten ni se envían completos ni el CVV)
  const [titular, setTitular] = useState('JUGADOR CANCHAYA');
  const [ultimosCuatro, setUltimosCuatro] = useState('4242');
  const [marca, setMarca] = useState<'VISA' | 'MASTERCARD'>('VISA');
  const [expiracion, setExpiracion] = useState('12/28');
  const [cvvTemporal, setCvvTemporal] = useState('');
  const [volteada, setVolteada] = useState(false);

  // Estado Yape QR
  const [yapeQr, setYapeQr] = useState<YapeQrResponse | null>(null);
  const [yapeOperacion, setYapeOperacion] = useState('123456');

  const [referenciaBilletera, setReferenciaBilletera] = useState('');
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [reservaPagada, setReservaPagada] = useState<ReservaResponse | null>(null);
  const [codigoComprobante, setCodigoComprobante] = useState<string>('');

  const queryClient = useQueryClient();
  const pagarMutation = usePagar();
  const generarQrYapeMutation = useGenerarQrYape();
  const comprobarPagoYapeMutation = useComprobarPagoYape();

  const invalidarCachesReserva = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/reservas/mis'] });
    queryClient.invalidateQueries({ queryKey: ['/api/reservas'] });
    queryClient.invalidateQueries({ queryKey: ['/api/canchas'] });
  };

  const montoAPagar = Number(reserva.saldoPendiente ?? reserva.precioTotal ?? 0);

  const seleccionarTarjetaPrueba = (t: TarjetaPrueba) => {
    setUltimosCuatro(t.terminacion);
    setMarca(t.marca);
    setExpiracion(t.terminacion === '0001' ? '01/21' : '12/28');
    setErrorMotivo(null);
  };

  const handleUltimosDigitosInput = (val: string) => {
    const soloDigitos = val.replace(/\D/g, '').slice(-4);
    setUltimosCuatro(soloDigitos);
  };

  const handleGenerarQrYape = async () => {
    if (!reserva.id) return;
    setErrorMotivo(null);
    try {
      const resp = await generarQrYapeMutation.mutateAsync({ id: reserva.id });
      setYapeQr(resp);
    } catch (err) {
      setErrorMotivo(getApiErrorMessage(err, 'No se pudo generar el código QR de Yape.'));
    }
  };

  React.useEffect(() => {
    if (metodoPago === 'BILLETERA' && !yapeQr && reserva.id && !generarQrYapeMutation.isPending) {
      handleGenerarQrYape();
    }
  }, [metodoPago, yapeQr, reserva.id]);

  const handleComprobarYape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserva.id || !yapeQr?.codigoReferencia) return;
    setErrorMotivo(null);
    setEstado('procesando');

    try {
      const resp = await comprobarPagoYapeMutation.mutateAsync({
        id: reserva.id,
        data: {
          codigoReferencia: yapeQr.codigoReferencia,
          numeroOperacion: yapeOperacion.trim() || '123456',
        },
      });

      if (resp.estadoPago === 'PROCESANDO' || resp.estadoReserva === 'PENDIENTE') {
        setErrorMotivo(
          resp.mensaje || 'El pago Yape sigue en verificación (estado PROCESANDO). Intenta nuevamente.'
        );
        setEstado('rechazado');
        return;
      }

      setReservaPagada({
        ...reserva,
        estado: 'CONFIRMADA',
        pagada: true,
        saldoPendiente: 0,
        montoPagado: Number(resp.monto ?? montoAPagar),
      });
      setCodigoComprobante(resp.numeroOperacion || yapeOperacion);
      invalidarCachesReserva();
      setEstado('aprobado');
    } catch (err) {
      setErrorMotivo(getApiErrorMessage(err, 'No se pudo comprobar el pago Yape.'));
      setEstado('rechazado');
    }
  };

  const handleProcesarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserva.id) return;
    setErrorMotivo(null);
    setEstado('procesando');

    const refGenerada =
      referenciaBilletera.trim() || `OP-${metodoPago}-${Date.now().toString().slice(-6)}`;

    const payload: Record<string, unknown> = {
      tipoPago: metodoPago,
      monto: montoAPagar,
      referencia: refGenerada,
    };

    if (metodoPago === 'TARJETA') {
      payload.marca = marca;
      payload.ultimosCuatro = (ultimosCuatro || '4242').padStart(4, '0').slice(-4);
    } else if (metodoPago === 'BILLETERA') {
      payload.proveedor = 'YAPE';
      payload.numeroOperacion = refGenerada;
    } else if (metodoPago === 'TRANSFERENCIA') {
      payload.banco = 'BCP';
      payload.codigoOperacion = refGenerada;
    }

    // Limpiar CVV efímero de memoria inmediatamente al enviar
    setCvvTemporal('');
    setVolteada(false);

    try {
      const resp = await pagarMutation.mutateAsync({
        id: reserva.id,
        data: payload as never,
      });
      setReservaPagada(resp);
      setCodigoComprobante(refGenerada);
      invalidarCachesReserva();
      setEstado('aprobado');
    } catch (err) {
      setErrorMotivo(getApiErrorMessage(err, 'La transacción fue rechazada por la pasarela.'));
      setEstado('rechazado');
    }
  };

  if (estado === 'procesando') {
    return (
      <div className="py-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-navy-50 border border-navy-200 flex items-center justify-center mx-auto">
          <Loader2 className="w-8 h-8 text-turf-600 animate-spin" />
        </div>
        <div>
          <h4 className="text-base font-bold text-navy-950 font-display">
            Procesando pago seguro...
          </h4>
          <p className="text-xs text-slate-500 mt-1">
            Validando operación con la entidad emisora simulada. Por favor espera.
          </p>
        </div>
      </div>
    );
  }

  if (estado === 'aprobado' && reservaPagada) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-turf-50 border border-turf-200 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-turf-600 text-white flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="text-base font-black text-turf-900 font-display">
            Pago Aprobado
          </h4>
          <p className="text-xs text-turf-800">
            Tu reserva #{reservaPagada.id} quedó confirmada correctamente.
          </p>
        </div>

        {/* Comprobante */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-bold text-navy-950 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-turf-600" />
              Comprobante de Operación Simulada
            </span>
            <span className="font-mono text-[11px] text-slate-500">{codigoComprobante}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Reserva:</span>
            <strong className="text-navy-950">#{reservaPagada.id}</strong>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Cancha:</span>
            <strong className="text-navy-950">
              {reservaPagada.canchaNombre || `Cancha #${reservaPagada.canchaId}`}
            </strong>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Método:</span>
            <strong className="text-navy-950">
              {metodoPago === 'TARJETA'
                ? `${marca} terminada en ${ultimosCuatro}`
                : metodoPago === 'BILLETERA'
                ? 'Yape QR'
                : metodoPago}
            </strong>
          </div>
          <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-100">
            <span>Monto pagado:</span>
            <strong className="text-base font-black text-turf-700">
              S/. {Number(reservaPagada.montoPagado ?? montoAPagar).toFixed(2)}
            </strong>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          className="w-full"
          onClick={() => onPagoExitoso(reservaPagada)}
        >
          {textoBotonExito}
        </Button>
      </div>
    );
  }

  if (estado === 'rechazado') {
    return (
      <div className="space-y-4">
        <div className="p-5 rounded-2xl bg-red-50 border border-red-200 text-center space-y-2">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
          <h4 className="text-base font-black text-red-900 font-display">
            Pago Rechazado
          </h4>
          <p className="text-xs text-red-700">
            {errorMotivo || 'La operación no pudo ser autorizada. Prueba con otra tarjeta o código de prueba.'}
          </p>
        </div>

        <div className="flex gap-2">
          {onCancelar && (
            <Button type="button" variant="ghost" className="flex-1" onClick={onCancelar}>
              Cancelar
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            className="flex-1"
            onClick={() => {
              setErrorMotivo(null);
              setEstado('formulario');
            }}
            icon={<RotateCcw className="w-4 h-4" />}
          >
            Intentar nuevamente
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Aviso Obligatorio */}
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="font-semibold">
          Pago simulado: no ingreses datos reales. No almacenamos números de tarjeta ni CVV.
        </span>
      </div>

      {/* Selector de Método */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'TARJETA' as PagoRequestTipoPago, label: 'Tarjeta', icon: CreditCard },
          { id: 'BILLETERA' as PagoRequestTipoPago, label: 'Yape QR', icon: Smartphone },
          { id: 'TRANSFERENCIA' as PagoRequestTipoPago, label: 'Transferencia', icon: Landmark },
          { id: 'EFECTIVO' as PagoRequestTipoPago, label: 'Efectivo', icon: Banknote },
        ].map((item) => {
          const Icon = item.icon;
          const activo = metodoPago === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMetodoPago(item.id);
                setErrorMotivo(null);
              }}
              className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                activo
                  ? 'border-turf-600 bg-turf-50 text-turf-900 ring-1 ring-turf-500'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className={`w-4 h-4 ${activo ? 'text-turf-600' : 'text-slate-400'}`} />
              <span className="text-[11px] font-bold">{item.label}</span>
            </button>
          );
        })}
      </div>

      {metodoPago === 'BILLETERA' ? (
        <div className="space-y-4">
          {!yapeQr ? (
            <div className="p-6 rounded-xl bg-purple-50/40 border border-purple-200 text-center space-y-3">
              {generarQrYapeMutation.isPending ? (
                <div className="py-4 space-y-2">
                  <Loader2 className="w-8 h-8 text-purple-700 animate-spin mx-auto" />
                  <p className="text-xs font-semibold text-purple-950">
                    Generando código QR oficial de Yape...
                  </p>
                </div>
              ) : (
                <>
                  <QrCode className="w-10 h-10 text-purple-700 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-navy-950">
                      Pagar S/. {montoAPagar.toFixed(2)} con QR Yape
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {errorMotivo || 'Genera el código QR para escanear y pagar.'}
                    </p>
                  </div>
                  <div className="flex gap-2 justify-center pt-2">
                    {onCancelar && (
                      <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
                        Cancelar
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleGenerarQrYape}
                      icon={<QrCode className="w-4 h-4" />}
                    >
                      Reintentar Generar QR
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <form onSubmit={handleComprobarYape} className="space-y-4">
              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200 flex flex-col sm:flex-row items-center gap-4">
                {yapeQr.qrImagenBase64 && (
                  <img
                    src={yapeQr.qrImagenBase64}
                    alt="Código QR Yape"
                    className="w-36 h-36 rounded-xl border border-purple-200 bg-white p-1.5 shrink-0"
                  />
                )}
                <div className="text-xs space-y-1.5 text-center sm:text-left min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px]">
                    {yapeQr.proveedor || 'YAPE'} • {yapeQr.moneda || 'PEN'} {Number(yapeQr.monto ?? montoAPagar).toFixed(2)}
                  </span>
                  <p className="font-bold text-navy-950 truncate">{yapeQr.titular || 'CanchaYa SAC'}</p>
                  {yapeQr.numeroDestino && (
                    <p className="text-slate-600 font-mono">Destino: {yapeQr.numeroDestino}</p>
                  )}
                  <p className="text-[11px] text-slate-500 font-mono break-all">
                    Ref: {yapeQr.codigoReferencia}
                  </p>
                  {yapeQr.expiraEn && (
                    <p className="text-[10px] text-slate-500">
                      Expira: {new Date(yapeQr.expiraEn).toLocaleTimeString('es-PE')}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700">
                  Códigos de prueba Yape (según backend):
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { code: '123456', label: '123456 (Aprueba)' },
                    { code: '000000', label: '000000 (Rechaza)' },
                    { code: '999999', label: '999999 (Procesando)' },
                  ].map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setYapeOperacion(item.code)}
                      className={`p-1.5 rounded-lg border text-[11px] font-semibold transition ${
                        yapeOperacion === item.code
                          ? 'border-purple-600 bg-purple-50 text-purple-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label className="block text-[11px] font-semibold text-slate-700 pt-1">
                  Número de operación Yape
                </label>
                <input
                  type="text"
                  value={yapeOperacion}
                  onChange={(e) => setYapeOperacion(e.target.value)}
                  placeholder="Ej. 123456"
                  required
                  className="w-full text-xs font-mono px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
                />
              </div>

              <div className="pt-2 flex gap-2 justify-end border-t border-slate-100">
                {onCancelar && (
                  <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
                    Cancelar
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={comprobarPagoYapeMutation.isPending}
                >
                  Comprobar Pago Yape
                </Button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <form onSubmit={handleProcesarPago} className="space-y-4">
          {metodoPago === 'TARJETA' ? (
            <div className="space-y-4">
              {/* Tarjeta Visual Animada */}
              <div className="perspective-[1000px]">
                <div
                  className={`relative w-full max-w-sm mx-auto h-44 rounded-2xl p-5 text-white shadow-xl transition-transform duration-500 ${
                    marca === 'VISA'
                      ? 'bg-gradient-to-br from-navy-950 via-navy-900 to-turf-900'
                      : 'bg-gradient-to-br from-slate-900 via-navy-950 to-amber-900'
                  }`}
                  style={{
                    transform: volteada ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transformStyle: 'preserve-3d',
                  }}
                >
                  {!volteada ? (
                    <div className="h-full flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-7 rounded-md bg-amber-300/80 border border-amber-200/60" />
                        <span className="text-xs font-black tracking-widest uppercase text-limeAccent-400">
                          {marca}
                        </span>
                      </div>

                      <div className="font-mono text-lg sm:text-xl tracking-[0.18em] font-bold">
                        •••• •••• •••• {(ultimosCuatro || '4242').padEnd(4, '•')}
                      </div>

                      <div className="flex items-end justify-between text-[11px]">
                        <div>
                          <span className="block text-[9px] text-slate-400 uppercase">Titular</span>
                          <span className="font-semibold tracking-wider uppercase">
                            {titular || 'JUGADOR CANCHAYA'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[9px] text-slate-400 uppercase">Vence</span>
                          <span className="font-mono font-semibold">{expiracion || '12/28'}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="h-full flex flex-col justify-between"
                      style={{ transform: 'rotateY(180deg)' }}
                    >
                      <div className="w-full h-9 bg-slate-950/90 -mx-5 px-5 mt-2" />
                      <div className="bg-white/90 text-navy-950 px-3 py-1.5 rounded flex items-center justify-between text-xs font-mono">
                        <span className="text-slate-500 text-[10px]">CVV Simulado</span>
                        <span className="font-bold">{cvvTemporal ? '•••' : '•••'}</span>
                      </div>
                      <p className="text-[10px] text-slate-300 text-center">
                        Tarjeta de prueba • Sin cargo real
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Selector Rápido de Tarjetas de Prueba del Backend */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Tarjetas de prueba (según contrato backend):
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {TARJETAS_PRUEBA.map((t) => {
                    const activa = ultimosCuatro === t.terminacion;
                    return (
                      <button
                        key={t.terminacion}
                        type="button"
                        onClick={() => seleccionarTarjetaPrueba(t)}
                        className={`p-2 rounded-lg border text-left transition ${
                          activa
                            ? 'border-turf-600 bg-turf-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-navy-950 block">
                          {t.etiqueta}
                        </span>
                        <span className="text-[10px] text-slate-500 block truncate">
                          {t.descripcion}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Campos efímeros */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Últimos 4 dígitos
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={ultimosCuatro}
                    onFocus={() => setVolteada(false)}
                    onChange={(e) => handleUltimosDigitosInput(e.target.value)}
                    placeholder="4242"
                    className="w-full text-xs font-mono px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Vencimiento
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={expiracion}
                    onFocus={() => setVolteada(false)}
                    onChange={(e) => setExpiracion(e.target.value)}
                    placeholder="12/28"
                    className="w-full text-xs font-mono px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    CVV (no guardado)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cvvTemporal}
                    onFocus={() => setVolteada(true)}
                    onBlur={() => setVolteada(false)}
                    onChange={(e) => setCvvTemporal(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="123"
                    className="w-full text-xs font-mono px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Titular (simulado)
                </label>
                <input
                  type="text"
                  value={titular}
                  onFocus={() => setVolteada(false)}
                  onChange={(e) => setTitular(e.target.value)}
                  placeholder="NOMBRE EN LA TARJETA"
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Código / Referencia de Operación (opcional)
              </label>
              <input
                type="text"
                value={referenciaBilletera}
                onChange={(e) => setReferenciaBilletera(e.target.value)}
                placeholder="Ej. OP-998877"
                className="w-full text-xs px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-turf-500"
              />
            </div>
          )}

          <div className="pt-2 flex gap-2 justify-end border-t border-slate-100">
            {onCancelar && (
              <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
                Cancelar
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              className="flex-1 sm:flex-none"
              isLoading={pagarMutation.isPending}
            >
              Pagar S/. {montoAPagar.toFixed(2)}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
