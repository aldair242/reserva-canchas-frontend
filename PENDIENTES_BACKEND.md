# Pendientes y Observaciones del Backend

Este documento registra el estado de los puntos observados anteriormente respecto al contrato OpenAPI real (`docs/openapi.json`).

---

## 1. Campos de `ReservaResponse` (Resuelto e Integrado)
- El contrato actual de `ReservaResponse` **ya incluye**:
  - `fechaLimitePago`: Fecha y hora límite para abonar el saldo antes de la cancelación automática (15 minutos).
  - `saldoPendiente`: Saldo restante pendiente de pago.
  - `montoPagado`: Monto total abonado a la reserva.
  - `montoReembolsado`: Monto reembolsado por cancelaciones o variaciones favorables de tarifa.
- **Integración en frontend**: Se muestran en `MisReservasPage.tsx` y `PasarelaSimuladaPanel.tsx` utiliza `saldoPendiente ?? precioTotal`.

---

## 2. Endpoints de Administradores de Sede (Confirmados e Integrados)
- `GET /api/admin/usuarios/administradores-sede` (`listarAdministradoresSede`)
- `POST /api/admin/usuarios/administradores-sede` (`crearAdministradorSede`)
- `PUT /api/admin/usuarios/administradores-sede/{id}` (`actualizarAdministradorSede`)
- `DELETE /api/admin/usuarios/administradores-sede/{id}` (`eliminarAdministradorSede`)

---

## 3. Consulta Global de Partidos para Administradores (Resuelto e Integrado)
- El backend expone `GET /api/partidos` (`listarTodos`, paginado con `PagePartidoResponse`).
- **Integración en frontend**: Integrado en `DemoYoloPage.tsx` para listar todos los partidos del sistema.

---

## 4. Inconsistencia puntual observada en datos de prueba (Partido #20)
- En una captura de prueba se observó un partido `#20` en estado `FINALIZADO` con `golesEquipoA = 0` / `golesEquipoB = 0` a pesar de tener eventos de `GOL` confirmados en su historial. El frontend muestra estrictamente los campos `golesEquipoA` y `golesEquipoB` devueltos por `GET /api/partidos/{id}` sin recalcular ni inventar marcadores en cliente.
- Además, `DemoYoloPage.tsx` ahora bloquea el inicio del tracker, la grabación y el registro de detecciones si el partido no está en estado `EN_JUEGO`, en correspondencia con la validación `OperacionNoPermitidaException` de `DetectorPorYolo.java`.
