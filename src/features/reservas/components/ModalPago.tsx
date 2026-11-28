import React from 'react';
import type { ReservaResponse } from '@/api/model/reservaResponse';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PasarelaSimuladaPanel } from './PasarelaSimuladaPanel';
import { Calendar, Clock } from 'lucide-react';

interface ModalPagoProps {
  reserva: ReservaResponse;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (reservaActualizada: ReservaResponse) => void;
}

export const ModalPago: React.FC<ModalPagoProps> = ({
  reserva,
  isOpen,
  onClose,
  onSuccess,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Completar Pago de Reserva"
      size="md"
    >
      <div className="space-y-4">
        {/* Resumen del Monto y Reserva */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Reserva #{reserva.id}</span>
            <StatusBadge status={reserva.estado || 'PENDIENTE'} />
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div>
              <span className="font-bold text-slate-900 block text-sm">
                {reserva.canchaNombre || `Cancha #${reserva.canchaId}`}
              </span>
              <span className="text-xs text-slate-500">Reserva CanchaYa</span>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Total a Pagar</span>
              <span className="text-2xl font-black text-turf-700 font-display">
                S/. {Number(reserva.precioTotal || 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 pt-2 border-t border-slate-200">
            <span className="flex items-center gap-1 font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {reserva.fecha}
            </span>
            <span className="flex items-center gap-1 font-medium">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {reserva.horaInicio} - {reserva.horaFin}
            </span>
          </div>
        </div>

        <PasarelaSimuladaPanel
          reserva={reserva}
          onPagoExitoso={onSuccess}
          onCancelar={onClose}
          textoBotonExito="Finalizar y Ver Reserva"
        />
      </div>
    </Modal>
  );
};
