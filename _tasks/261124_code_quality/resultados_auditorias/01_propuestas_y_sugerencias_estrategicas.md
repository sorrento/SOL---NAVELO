# Propuestas y Sugerencias Estratégicas (Sección 3: Radiografía del Stack, Esquema e Idoneidad)

> **Documento base:** [01_reporte_arquitectura_y_capas.md](./01_reporte_arquitectura_y_capas.md) (Sección 3)
> **Propósito:** Traducir el diagnóstico informativo de plataforma, esquema y topología en opciones concretas de mejora, clasificadas por horizonte de ejecución, impacto y coste, para facilitar la toma de decisiones del equipo.
> **Nota:** A diferencia de los hallazgos `[ARQ-01]`–`[ARQ-09]` (ya resueltos a nivel de código), estas propuestas implican decisiones de infraestructura, costes, seguridad de plataforma o modelo de datos.

---

## Resumen Ejecutivo de Prioridades

| Horizonte | Foco principal | Esfuerzo | Riesgo | Impacto esperado |
| :--- | :--- | :---: | :---: | :--- |
| **Inmediato (0–2 semanas)** | Cerrar `firestore.rules` + activar App Check + crear índices en `firestore.indexes.json` | Bajo | Bajo | Elimina exposición crítica de datos y reduce lecturas innecesarias |
| **Corto plazo (2–6 semanas)** | Reducir `onSnapshot` innecesarios, eliminar proxies de binarios con Signed URLs, unificar SDKs en `shared/` | Medio | Bajo-Medio | Ahorro directo en facturación Firebase (lecturas/egress) y menor latencia |
| **Mediano plazo (1–3 meses)** | Consolidar endpoints HTTP en `api/` (Cloud Run) y co-localizar región con usuarios/BD | Medio-Alto | Medio | Fin del mantenimiento duplicado entre `functions/` y `api/` y menor *cold start* |
| **Largo plazo (si escala el dominio)** | Evaluar almacén relacional (PostgreSQL / híbrido analítico) para reportes, neteo y SLA | Alto | Alto | Elimina patrones N+1 y habilita agregaciones/integridad referencial nativa |

---

## 1. Seguridad Estructural y Acceso Directo a Base de Datos — ✅ Solucionado (Reglas actualizadas)

> **Estado (2026-11-27):** ✅ Reglas de [firestore.rules](../../../firestore.rules) y [storage.rules](../../../storage.rules) actualizadas y cerradas por roles (`isSignedIn`, `isApproved`, `isDev`) manteniendo llamadas directas desde frontend y acceso por token acotado en `questionnaires`. Pendiente únicamente ejecutar `firebase deploy --only firestore:rules,storage` (y evaluar App Check más adelante).

### Diagnóstico en el reporte (Sección 3.3)
- El navegador consulta Firestore y Storage directamente.
- `firestore.rules` (L5–L50) presenta `allow read, write: if true;` en todas las colecciones declaradas, dejando la seguridad sin barrera efectiva en BD.

### Propuestas y sugerencias
1. **Cierre inmediato de `firestore.rules` (Prioridad P0):**
   - Exigir autenticación (`request.auth != null`) en todas las colecciones como línea base mínima.
   - Incorporar validación por rol/pertenencia (por ejemplo, usando Custom Claims de Firebase Auth para `admin` / `dev` y validación de `companyId` o `userId` para clientes) de modo que un usuario autenticado no pueda leer ni mutar tickets o transacciones de otras empresas.
   - Revisar en paralelo las reglas de **Firebase Storage** (`gs://ticketator`) para alinear permisos de lectura/escritura por carpeta de ticket/usuario.
2. **Activar Firebase App Check:**
   - Proteger Firestore, Storage y Cloud Functions con App Check (reCAPTCHA Enterprise / v3 en web) para evitar consumo abusivo o scraping directo contra los endpoints del proyecto desde fuera de la SPA.
3. **Mover mutaciones críticas detrás de API / Callable Functions (Mediano plazo):**
   - Operaciones con invariantes de negocio complejos (`batchDeployTickets`, `peer_transactions`, cambios de estado con reglas de SLA o auditoría) conviene ejecutarlas vía `api/` (Cloud Run) o funciones autenticadas con `firebase-admin`, evitando que las reglas declarativas de Firestore tengan que replicar lógica de negocio compleja.

---

## 2. Costes, Lecturas en Tiempo Real y Tráfico de Binarios — ⏸️ Diferido / No prioritario por bajo volumen

> **Estado (2026-11-27):** ⏸️ **Diferido.** Con el volumen actual de actividad no hay impacto relevante en factura, y la subida directa a Storage ya es el camino primario (los endpoints de proxy actúan solo como fallback). Se mantiene en vigilancia únicamente acotar la suscripción principal de `tickets` (archivados / `limit`) si el histórico crece significativamente.

### Diagnóstico en el reporte (Sección 3.3)
- Al menos 8 servicios (`ticketService.ts`, `emailerService.ts`, `peerBalanceService.ts`, `projectNotificationService.ts`, `questionnaireService.ts`, `systemSettingsService.ts`, `timeSessionService.ts`, `userService.ts`) mantienen suscripciones `onSnapshot` activas.
- Las subidas/descargas de archivos pasan por proxies en cómputo (`ticketator_getImageProxy`, `ticketator_uploadFile` en `functions/` y `/api/v1/upload` en `api/`), duplicando latencia, memoria y egress.

### Propuestas y sugerencias
1. **Auditar y segmentar los `onSnapshot` por necesidad real de tiempo real:**
   - **Mantener tiempo real (`onSnapshot`)** únicamente donde la colaboración simultánea aporta valor visible: tablero Kanban activo, detalle de ticket abierto (comentarios) o sesiones de tiempo activas.
   - **Migrar a lectura bajo demanda (`getDocs` / `getDoc` con caché en cliente)** datos de baja mutabilidad o administrativos: `systemSettingsService`, catálogos de empresas/subsecciones, listados históricos/archivados y reportes de `emailer` o cuestionarios cerrados.
   - **Acotar cada listener activo:** aplicar siempre `where(...)` + `limit(...)` (o ventana temporal) en lugar de escuchar colecciones completas sin límite.
   - *Mejora complementaria en Frontend:* introducir una capa ligera de caché/sincronización (p. ej. TanStack Query) sobre las lecturas bajo demanda para evitar refetches repetidos al cambiar de vista.
2. **Eliminar proxies de binarios mediante URLs firmadas (Signed URLs):**
   - En lugar de enviar archivos a través de `busboy` (`functions/`) o `multer` (`api/`), generar desde el backend una **Signed URL** de subida/lectura directa hacia `gs://ticketator` (o usar el SDK de Storage en cliente con reglas estrictas de tamaño y `contentType`).
   - Esto reduce consumo de RAM y tiempo de ejecución en Cloud Functions/Cloud Run, evita límites de tamaño de payload HTTP (32 MB en Cloud Functions Gen 1/2) y elimina el doble tránsito de red.

---

## 3. Modelo de Datos: Optimizar Firestore vs. Migrar a Relacional

### Diagnóstico en el reporte (Sección 3.3)
- El dominio es altamente relacional (`tickets`, subcolección `comments`, `users`, `companies`, `peer_transactions`, `deploy_batches`, `questionnaires`).
- Existen descargas completas de `collection(db, 'tickets')` e iteraciones N+1 sobre subcolecciones `comments` en cliente (`ticketService.ts` L1456, L2011; `userService.ts` L316).
- `firestore.indexes.json` está vacío (`"indexes": []`), delegando filtros y ordenaciones combinadas en la memoria del navegador.

### Propuestas y sugerencias (en dos fases)

#### Fase A — Optimización dentro de Firestore — ✅ Aplicada (2026-11-27)
- [x] **Poblar `firestore.indexes.json`:** añadidos índices compuestos para `emailer_reports` (`clientId` + `createdAt`), `releaseReports` (`projectName` + `createdAt`), `tickets` (`authorId`/`companyName`/`status` + `createdAt`) y `fieldOverrides` de `COLLECTION_GROUP` en `comments.authorRole`. *(Pendiente ejecutar `firebase deploy --only firestore:indexes`).*
- [x] **Eliminar patrones N+1 y lecturas de colección completa:**
  - `ticketCatalogService.getRecentProjects`: acotado con `orderBy('createdAt', 'desc')` y `limit(50)` en lugar de descargar todo el historial del autor.
  - `userService.fixUserCommentsToUserRole`: reemplazado el escaneo completo de `tickets` + subcolecciones `comments` por `collectionGroup(db, 'comments')` filtrado (`authorRole == 'dev'`) y consulta filtrada en `tickets`.
  - `ticketCommentsService.addComment`: añadido incremento atómico de `commentCount` (`increment(1)`) en el documento padre del ticket.
- [ ] **Pre-agregar métricas en backend (opcional a futuro):** calcular totales de horas o resúmenes mediante triggers si los dashboards crecen en volumen.

#### Fase B — Cuándo y cómo evolucionar hacia SQL / Híbrido (Mediano-Largo plazo)
- **Señales de disparo para migrar:** crecimiento sostenido del volumen de tickets/comentarios que vuelva costosas las agregaciones en cliente, necesidad de reportes financieros/SLA complejos multi-tabla, o requisitos estrictos de integridad referencial y transacciones multi-entidad.
- **Opción recomendada si llega ese punto (Enfoque Híbrido antes que *Big Bang*):**
  - Mantener Firestore solo para el estado colaborativo en vivo (si se necesita), o migrar progresivamente a **PostgreSQL** (Cloud SQL / Supabase) exponiendo todos los datos a través de `api/`.
  - Como paso intermedio de bajo riesgo para analítica pesada (reportes de tiempos, neteo entre pares, SLA históricos), replicar eventos de Firestore hacia **BigQuery** o una base analítica de solo lectura mediante extensión oficial de Firebase, sin reescribir la app operativa.

---

## 4. Latencias y Despliegue Regional

### Diagnóstico en el reporte (Sección 3.3)
- Las Cloud Functions HTTP invocadas desde el frontend apuntan a `us-central1-artbpo.cloudfunctions.net`.
- Las llamadas síncronas con Gemini suman latencia de red (si los usuarios están en Europa o Sudamérica) más posibles *cold starts*.

### Propuestas y sugerencias
1. **Co-localización regional:**
   - Verificar la región real de la base Firestore `'ticketator'` y del bucket `gs://ticketator`.
   - Desplegar los servicios HTTP (Cloud Functions / Cloud Run) en la misma región que Firestore y lo más cerca posible de la mayoría de usuarios (p. ej. `europe-west1` si la operación principal es en España/Europa, o `southamerica-east1` / `us-east1` según corresponda), evitando saltos transatlánticos innecesarios entre cómputo y BD.
2. **Mitigar *cold starts* y percepción de espera en IA:**
   - Configurar `minInstances: 1` exclusivamente en el endpoint HTTP más crítico e interactivo (si el presupuesto lo permite), dejando `minInstances: 0` en tareas asíncronas o triggers de fondo.
   - Para generaciones largas con Gemini (notas de release, checklists, resúmenes), usar respuesta en *streaming* o patrón asíncrono (la función actualiza un campo en Firestore y la UI reacciona) en lugar de bloquear una petición HTTP síncrona larga.
3. **Centralizar la URL base en configuración de entorno — ✅ Aplicado (2026-11-27):**
   - Centralizadas `FUNCTIONS_BASE_URL` (`VITE_FUNCTIONS_BASE_URL`) y `API_BASE_URL` (`VITE_API_BASE_URL`) mediante `getCloudFunctionUrl()` y `getApiUrl()` en [src/config/firebase.ts](../../../src/config/firebase.ts), eliminando las URLs hardcodeadas en `checklistService.ts`, `releaseReportService.ts`, `ticketMaintenanceService.ts`, `ticketService.ts` y `ticketStorageService.ts`.

---

## 5. Complejidad Operativa (Triple Backend) y *Vendor Lock-in*

### Diagnóstico en el reporte (Sección 3.3)
- Existen tres backends TypeScript independientes (`functions/`, `api/`, `mcp-server/`) con dependencias duplicadas (`firebase-admin`, `resend`, `@google/generative-ai`) y versiones divergentes (`@google/generative-ai` en `0.24.1` en frontend vs. `0.17.1` en `functions/` y `api/`).
- El frontend importa SDKs de Firebase directamente en servicios, dificultando tests de integración sin emuladores.

### Propuestas y sugerencias
1. **Corto plazo — Unificación de dependencias y paquete compartido (`shared/`):**
   - Configurar workspaces (`npm workspaces`) o un paquete interno `packages/shared` para compartir tipos de dominio (`Ticket`, `Comment`, `User`), esquemas `zod`, constantes de rutas de Storage y utilidades puras (`slaUtils`, `ticketFlow`) entre frontend, `functions/`, `api/` y `mcp-server/`.
   - Alinear la versión de `@google/generative-ai` en todo el repositorio y **retirar `@google/generative-ai` del frontend** si aún quedara alguna invocación directa desde navegador (toda llamada a IA debe pasar por backend para no exponer claves ni prompts sensibles).
2. **Mediano plazo — Reducir de 3 backends a 2 roles claros — ✅ Aplicado (2026-11-27):**
   - **Consolidación HTTP en `api/` (Cloud Run):** `functions/` queda únicamente con los 7 triggers orientados a eventos de Firestore (`ticketator_onTicketCreated`, `ticketator_onTicketUpdated`, `ticketator_onCommentCreated`, `ticketator_onDeployBatchCreated`, `ticketator_onUserCreated`, `ticketator_onUserUpdated`, `ticketator_onEmailerReportCreated`).
   - Los endpoints HTTP fueron migrados y autenticados en `api/`:
     - `POST /api/v1/ai/process-ticket` (antes `ticketator_processTicketHttp`)
     - `POST /api/v1/ai/release-notes` (antes `ticketator_generateReleaseNotesHttp`)
     - `POST /api/v1/ai/checklist` (antes `ticketator_generateChecklistHttp`)
     - `POST /api/v1/tickets/reminders/send` (antes `ticketator_sendClientRemindersHttp`)
     - `GET /api/v1/upload/image-proxy` (antes `ticketator_getImageProxy`) y `POST /api/v1/upload` como único proxy de subida (eliminado `ticketator_uploadFile`).
   - Frontend actualizado (`checklistService.ts`, `releaseReportService.ts`, `ticketMaintenanceService.ts`, `ticketService.ts`, `ticketStorageService.ts`) usando `getApiUrl(...)` y `getApiAuthHeaders(...)` con Firebase ID Token en `src/config/firebase.ts`. *(Pendiente redesplegar `api/` en Cloud Run, `functions` y frontend).*
3. **Desacoplamiento progresivo del SDK Firebase en Frontend:**
   - Aprovechando que la capa `src/services/` ya fue modularizada (`ARQ-01` y `ARQ-07`), definir contratos/interfaces de repositorio claros para `tickets`, `auth` y `storage`. Esto permite testear flujos completos de UI/servicios con implementaciones *in-memory* en Vitest/Jest sin levantar emuladores de Firebase, y deja abierta la puerta a migrar cualquier pieza a `api/` REST en el futuro sin reescribir componentes React.

---

## 6. Checklist de Decisión Recomendado para el Equipo

Antes de abrir tareas técnicas derivadas de este documento, se sugiere validar estas 5 preguntas en una sesión breve de arquitectura:

- [x] **Seguridad:** ¿Podemos cerrar `firestore.rules` y activar App Check esta misma semana sin romper flujos actuales de clientes o scripts? *(Reglas cerradas en `firestore.rules` y `storage.rules`; pendiente `firebase deploy --only firestore:rules,storage`).*
- [ ] **Costes:** ¿Qué vistas requieren actualización instantánea (`onSnapshot`) y cuáles pueden pasar a consulta bajo demanda + caché?
- [ ] **Región:** ¿Dónde está ubicada físicamente la mayoría de los usuarios y en qué región están creados hoy Firestore y Storage?
- [x] **Topología:** ¿Consolidamos todos los endpoints HTTP en `api/` (Cloud Run) dejando `functions/` solo para triggers de eventos? *(Implementado en código el 2026-11-27; pendiente despliegue de `api/`, `functions` y frontend).*
- [ ] **Datos:** ¿Con índices en `firestore.indexes.json` y denormalización de contadores basta para los próximos 12 meses, o hay un requisito de reporting/neteo que justifique replicar a PostgreSQL/BigQuery?
