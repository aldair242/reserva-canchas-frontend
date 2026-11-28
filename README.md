# CanchaYa - Frontend Oficial (`camaras-reales`)

Plataforma integral de reserva de canchas deportivas conectada con el backend Spring Boot (`http://localhost:8080`) y el servicio de visión artificial/cámaras reales en Python (`http://127.0.0.1:8000`).

Desarrollado con **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **TanStack Query v5**, **React Hook Form**, **Zod**, **Orval** y **Vitest**.

---

## Identidad y Sistema de Diseño CanchaYa

- **Estilo**: Deportivo, moderno, sobrio y de alto contraste visual.
- **Paleta de Colores**:
  - `turf` (Verde césped principal): `#16a34a` / `#15803d`
  - `navy` (Azul noche profundo): `#020617` / `#0b1120` / `#0f172a`
  - `limeAccent` (Lima enérgico): `#84cc16` / `#a3e635`
  - Colores semánticos de estado: Verde (confirmado/éxito), Ámbar (pendiente/advertencia) y Rojo (cancelado/error), acompañados siempre de texto descriptivo.
- **Tipografías**: Google Fonts **Plus Jakarta Sans** (títulos y display deportivo) e **Inter** (cuerpo de texto e interfaz).
- **Iconografía**: 100% libre de emojis en toda la interfaz de usuario; uso exclusivo de iconos sobrios de `lucide-react`.

---

## Arquitectura y Módulos Implementados

### 1. Páginas Públicas
- **Portada (`HomePage.tsx`)**: Hero deportivo con buscador integrado por deporte y sede, flujo en 3 pasos, catálogo de canchas destacadas y pie de página institucional.
- **Catálogo de Canchas (`CanchasPage.tsx` y `CanchaCard.tsx`)**: Filtros reactivos por deporte, sede, techado e iluminación nocturna, tarjetas técnicas con tarifas en Soles (`S/.`).
- **Detalle de Cancha (`CanchaDetallePage.tsx`)**: Información completa, horarios diurnos/nocturnos, selector de turnos y modal de reserva por pasos.
- **Login y Registro en 2 Columnas (`LoginPage.tsx`, `RegistroPage.tsx`)**: Validación con Zod, alternancia de visibilidad de contraseña y panel lateral informativo.
- **Invitación a Partido (`InvitacionDetallePage.tsx`)**: Convocatoria oficial, alineaciones, unión para jugadores autenticados o invitados con nombre/apellido (`POST /api/invitaciones/{token}/unirse`) y reclamo de perfil (`POST /api/invitaciones/{token}/reclamar`).

### 2. Experiencia del Jugador (`JUGADOR`) y Tiempo Real
- **Tiempo Real con SSE (`useRealtimeStream.ts` y `RealtimeToast.tsx`)**: Solicita tickets efímeros de un solo uso (`POST /api/realtime/ticket`), se conecta a `GET /api/realtime/stream?ticket=...` sin exponer el JWT en URLs, escucha `gol`, `marcador`, `clip`, `reserva`, `pago` y `camara`, muestra avisos en vivo y solicita automáticamente un ticket nuevo al reconectar.
- **Dashboard del Jugador (`DashboardJugadorPage.tsx`)**: Próxima reserva destacada, panel de pagos pendientes, historial de partidos recientes y estadísticas clave.
- **Pasarela Simulada Elegante (`PasarelaSimuladaPanel.tsx`, `ModalPago.tsx`, `ReservaPasosModal.tsx`)**:
  - Aviso visible: *"Pago simulado: no ingreses datos reales"*.
  - Tarjeta visual animada (frente/reverso) que no almacena ni envía el número completo ni el CVV (únicamente últimos 4 dígitos y marca).
  - Tarjetas de prueba alineadas con el backend: `4242` (Aprobada), `0002` (Sin fondos), `0001` (Expirada), `9999` (Procesando).
  - Estados completos: resumen, procesando, aprobado con comprobante y rechazado con motivo.
- **Mis Reservas (`MisReservasPage.tsx`)**: Pestañas de filtrado, pasarela simulada, reprogramación (`ReprogramarModal.tsx`) y cancelación (`CancelarModal.tsx`).
- **Detalle de Partido (`PartidoDetallePage.tsx`)**: Marcador digital actualizado por SSE, estado real de grabación segmentada (`escribiendo_video` y `tramos_sin_video`), alineaciones A y B, registro manual de goles, atribución, confirmación/descarte de eventos, reproductor y reintento de clips de video, código QR SVG y revocación de token.
- **Perfil y Rankings (`PerfilPage.tsx`, `RankingsPage.tsx`)**: Ficha deportiva oficial con filtros y podio olímpico Top 3.

### 3. Módulo de Administración, Cámaras Reales y Visión Artificial (`ADMIN` y `ADMIN_SEDE`)
- **Gestión de Sedes, Canchas y Reservas (`AdminSedesPage.tsx`, `AdminCanchasPage.tsx`, `AdminReservasPage.tsx`)**: Administración de complejos, tarifas y bloqueos por mantenimiento.
- **Administradores de Sede (`AdminUsuariosPage.tsx`)**: CRUD completo conectado a los endpoints generados por Orval.
- **Cámaras Reales, Streaming y Calibración (`AdminDispositivosPage.tsx`, `CamaraLiveStream.tsx`, `CalibracionCanchaModal.tsx`)**:
  - Listado de cámaras físicas detectadas (`GET /api/sensores/camaras/detectadas`), vinculación (`POST /api/sensores/camaras/{camaraId}/conectar-dispositivo`) y estado real (`GET /api/sensores/camaras/estado-dispositivo`).
  - Vista en vivo MJPEG con ticket temporal de un solo uso (`POST /api/sensores/camaras/{camaraId}/ticket-stream`) solicitando un ticket nuevo en cada reconexión.
  - Calibración visual interactiva sobre la imagen de la cámara: marcado de 4 esquinas de la pantalla del celular, polígonos de Arco A y Arco B, vista previa rectificada y guardado (`POST /api/sensores/calibracion/{canchaId}`).
  - Sin opciones de cámara simulada.
- **Control de Visión Artificial YOLOv8 (`DemoYoloPage.tsx`)**: Listado global de partidos (`GET /api/partidos`), inicio/detención del tracker YOLOv8 (`POST /api/sensores/tracker/{partidoId}/iniciar`, `POST /api/sensores/tracker/detener`), control manual de grabación MP4 e ingesta de eventos.

---

## Comandos de Ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo (puerto 5173)
npm run dev

# 3. Ejecutar pruebas unitarias (Vitest)
npm test

# 4. Compilar para producción (TypeScript + Vite)
npm run build

# 5. Regenerar cliente API desde OpenAPI oficial
npm run api:generar
```

---

## Pruebas y Calidad

- **Vitest**: 33/33 pruebas unitarias aprobadas en 9 archivos de test.
- **TypeScript**: 0 errores de compilación (`tsc -b` + `vite build`).
- **Zona Horaria y Moneda**: Horarios en `America/Lima` y precios en Soles peruanos (`S/.`).
- **Variables de entorno opcionales**:
  - `VITE_API_URL` (por defecto `http://localhost:8080`)
  - `VITE_DETECTOR_URL` (por defecto `http://127.0.0.1:8000`)

---

## Documentación Adicional
- [AVANCE.md](file:///c:/Users/jerem/OneDrive/Desktop/Desarrollo%20Web/reserva-canchas-frontend-main/AVANCE.md): Registro histórico de fases, matriz completa Endpoint/Pantalla/Estado y detalles técnicos.
- [PENDIENTES_BACKEND.md](file:///c:/Users/jerem/OneDrive/Desktop/Desarrollo%20Web/reserva-canchas-frontend-main/PENDIENTES_BACKEND.md): Observaciones del contrato OpenAPI del backend.
