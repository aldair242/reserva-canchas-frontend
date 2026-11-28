# Registro de Avance del Proyecto (AVANCE.md)

**Rama de trabajo**: `camaras-reales`  
**Última actualización**: 25/11/2026

---

## Resumen de Integración en `camaras-reales`

1. **Contrato OpenAPI sincronizado**: Descargado desde `http://localhost:8080/v3/api-docs` (**68 rutas / 79 operaciones**) y clientes generados con Orval (`npm run api:generar`) sin editar `src/api` manualmente.
2. **Cámaras reales y Calibración visual**:
   - Listado de cámaras físicas detectadas, conexión de dispositivo, estado de flujo/FPS, visor en vivo protegido con ticket temporal de un solo uso y renovación automática de ticket al reconectar (`AdminDispositivosPage.tsx`, `CamaraLiveStream.tsx`).
   - Modal interactivo de calibración sobre la imagen real de cámara para marcar 4 esquinas del celular, zonas Arco A y Arco B, vista previa rectificada y guardado (`CalibracionCanchaModal.tsx`).
   - Eliminadas las opciones de cámara simulada.
3. **Tiempo Real con SSE (`useRealtimeStream.ts` y `RealtimeToast.tsx`)**:
   - Obtención de ticket efímero (`POST /api/realtime/ticket`), suscripción `EventSource` a `GET /api/realtime/stream?ticket=...` para eventos `gol`, `marcador`, `clip`, `reserva`, `pago`, `camara`, avisos en vivo y reconexión con ticket nuevo.
4. **Partido Detallado (`PartidoDetallePage.tsx`)**:
   - Marcador en vivo por SSE, estado real de grabación (`escribiendo_video`), segmentos escritos y lista de `tramos_sin_video`, gol manual, atribución, confirmación, descarte y reproductor de clips.
5. **Pasarela Simulada Elegante (`PasarelaSimuladaPanel.tsx`, `ModalPago.tsx`, `ReservaPasosModal.tsx`)**:
   - Aviso *"Pago simulado: no ingreses datos reales"*, tarjeta visual animada, tarjetas de prueba (`4242`, `0002`, `0001`, `9999`), estados procesando/aprobado/rechazado, comprobante y cero almacenamiento/envío de número completo o CVV.
6. **Pruebas y Compilación**: `npx vitest run` (**33/33 tests aprobados**) y `npm run build` (**0 errores**).

---

## Matriz Endpoint, Pantalla y Estado

| Endpoint | Pantalla / Módulo | Estado |
|---|---|---|
| `POST /api/auth/login` | `LoginPage.tsx` | Integrado y verificado |
| `POST /api/auth/registro` | `RegistroPage.tsx` | Integrado y verificado |
| `GET /api/sedes` | `HomePage.tsx`, `SedesPage.tsx`, `AdminSedesPage.tsx` | Integrado |
| `POST /api/sedes`, `PUT /api/sedes/{id}`, `DELETE /api/sedes/{id}` | `AdminSedesPage.tsx` | Integrado |
| `GET /api/sedes/mis`, `GET /api/sedes/{id}` | `AdminSedesPage.tsx`, `AdminReservasPage.tsx` | Integrado |
| `GET /api/sedes/{id}/reservas` | `AdminReservasPage.tsx` | Integrado |
| `GET /api/canchas`, `GET /api/canchas/{id}` | `CanchasPage.tsx`, `CanchaDetallePage.tsx`, `AdminCanchasPage.tsx` | Integrado |
| `POST /api/canchas`, `PUT /api/canchas/{id}`, `DELETE /api/canchas/{id}` | `AdminCanchasPage.tsx` | Integrado |
| `POST /api/canchas/{id}/bloqueos` | `AdminCanchasPage.tsx` | Integrado |
| `GET /api/canchas/{id}/disponibilidad` | `CanchaDetallePage.tsx`, `ReprogramarModal.tsx` | Integrado |
| `POST /api/reservas` | `ReservaPasosModal.tsx` | Integrado |
| `GET /api/reservas/mis` | `MisReservasPage.tsx`, `DashboardJugadorPage.tsx` | Integrado |
| `POST /api/reservas/{id}/pagar` | `PasarelaSimuladaPanel.tsx` (`ModalPago`, `ReservaPasosModal`) | Integrado + cubierto en tests unitarios |
| `POST /api/reservas/{id}/yape/qr`, `POST /api/reservas/{id}/yape/comprobar` | `PasarelaSimuladaPanel.tsx` | Integrado |
| `PUT /api/reservas/{id}/cancelar` | `CancelarModal.tsx` (`MisReservasPage.tsx`) | Integrado |
| `PUT /api/reservas/{id}/reprogramar` | `ReprogramarModal.tsx` (`MisReservasPage.tsx`) | Integrado |
| `GET /api/partidos` | `DemoYoloPage.tsx` | Integrado |
| `POST /api/partidos`, `GET /api/partidos/mis`, `GET /api/partidos/{id}` | `ReservaPasosModal.tsx`, `MisPartidosPage.tsx`, `PartidoDetallePage.tsx` | Integrado |
| `PUT /api/partidos/{id}/iniciar`, `PUT /api/partidos/{id}/finalizar` | `PartidoDetallePage.tsx` | Integrado |
| `POST /api/partidos/{id}/participantes` | `PartidoDetallePage.tsx` | Integrado |
| `POST /api/partidos/{id}/invitacion/revocar` | `PartidoDetallePage.tsx` | Integrado |
| `GET /api/partidos/{partidoId}/eventos`, `POST /api/partidos/{partidoId}/eventos` | `PartidoDetallePage.tsx` | Integrado |
| `PUT /api/eventos/{id}/atribuir`, `confirmar`, `descartar` | `PartidoDetallePage.tsx` | Integrado |
| `GET /api/partidos/{id}/clips`, `GET /api/clips/{id}`, `GET /api/clips/archivos/{nombreArchivo}` | `PartidoDetallePage.tsx` | Integrado |
| `PUT /api/clips/{id}/descartar`, `POST /api/clips/{id}/reintentar` | `PartidoDetallePage.tsx` | Integrado |
| `GET /api/invitaciones/{token}`, `POST /unirse`, `POST /reclamar`, `GET /enlace-reclamo` | `InvitacionDetallePage.tsx`, `PartidoDetallePage.tsx` | Integrado |
| `GET /api/jugadores`, `GET /api/jugadores/me`, `GET /api/jugadores/{id}`, `estadisticas` | `PerfilPage.tsx`, `PartidoDetallePage.tsx` | Integrado |
| `GET /api/rankings` | `RankingsPage.tsx` | Integrado |
| `GET/POST/PUT/DELETE /api/admin/usuarios/administradores-sede` | `AdminUsuariosPage.tsx` | Integrado |
| `GET /api/canchas/{canchaId}/dispositivos`, `POST /sensores`, `POST /camaras`, `GET /dispositivos/{id}`, `PUT /desactivar` | `AdminDispositivosPage.tsx` | Integrado |
| `GET /api/sensores/camaras/detectadas` | `AdminDispositivosPage.tsx` | Integrado (sin probar en navegador con hardware activo) |
| `POST /api/sensores/camaras/{camaraId}/conectar-dispositivo` | `AdminDispositivosPage.tsx` | Integrado (sin probar en navegador) |
| `GET /api/sensores/camaras/estado-dispositivo` | `AdminDispositivosPage.tsx` | Integrado (sin probar en navegador) |
| `POST /api/sensores/camaras/{camaraId}/ticket-stream` | `CamaraLiveStream.tsx`, `CalibracionCanchaModal.tsx` | Integrado y cubierto en tests unitarios |
| `GET /api/sensores/calibracion/{canchaId}`, `POST /api/sensores/calibracion/{canchaId}` | `CalibracionCanchaModal.tsx` | Integrado y cubierto en tests unitarios |
| `GET /api/sensores/grabaciones/partidos/{partidoId}/estado`, `manifiesto` | `PartidoDetallePage.tsx`, `DemoYoloPage.tsx` | Integrado |
| `POST /api/sensores/grabaciones/partidos/{partidoId}/iniciar`, `detener` | `DemoYoloPage.tsx` | Integrado |
| `GET /api/sensores/tracker/estado`, `POST /tracker/{partidoId}/iniciar`, `POST /tracker/detener` | `DemoYoloPage.tsx` | Integrado |
| `POST /api/sensores/yolo/partidos/{partidoId}/deteccion`, `camaras/{camaraId}/deteccion` | `DemoYoloPage.tsx` | Integrado |
| `POST /api/realtime/ticket`, `GET /api/realtime/stream` | `useRealtimeStream.ts`, `RealtimeToast.tsx`, `PartidoDetallePage.tsx` | Integrado y cubierto en tests unitarios |
| `GET /api/realtime/estado` | Disponible en cliente Orval (`useEstado`) | Sin vista dedicada (consultable por API) |
| `POST /api/sensores/eventos`, `POST /api/sensores/latido` | Uso hardware IoT / Python detector | No aplica en navegador web |
