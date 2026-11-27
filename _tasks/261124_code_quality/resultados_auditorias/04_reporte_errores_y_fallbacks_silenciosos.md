# Reporte de Auditoría: Errores y Fallbacks Silenciosos

## 0. Estado de Reparación
- [x] `[ERR-01]` Tasa de cambio EUR/CLP por defecto (`1035.0`) sin marcar ni avisar en cálculos financieros (Crítico)
- [x] `[ERR-02]` Persistencia financiera en `peerBalanceService` oculta fallos de Firestore devolviendo éxito (Crítico)
- [x] `[ERR-03]` Perfil de fallback en `AuthContext` asigna rol/estado sintético ante fallo de sincronización (Crítico)
- [x] `[ERR-04]` Middleware `authenticate` asigna rol por defecto sin verificar estado y oculta errores 500 como 401 (Alto)
- [x] `[ERR-05]` `ticketService` y `timeSessionService` ocultan fallos de escritura en Firestore haciendo solo `console.warn` (Alto)
- [x] `[ERR-06]` `ticketCatalogService` silencia errores con múltiples `catch {}` vacíos y desincroniza Firestore/localStorage (Alto)
- [x] `[ERR-07]` `geminiService` y `releaseReportService` devuelven fallbacks como éxito y persisten `blob:` URLs efímeras (Alto)
- [x] `[ERR-08]` `resendService` y `ticketEnrichService` silencian fallos de envío de email y marcan `creationNotificationSent: true` (Alto)
- [x] `[ERR-09]` `dispatchQuickClipTicket` ejecuta creación y subida en IIFE desacoplada sin notificación de error al usuario (Alto)
- [x] `[ERR-10]` `KanbanBoard` carece de manejo de error en `handleDragEnd` y silencia fallos de carga de subsecciones (Medio)
- [x] `[ERR-11]` `ticketMaintenanceService` marca `localStorage` como ejecutado incluso cuando falla la API de recordatorios (Medio)
- [x] `[ERR-12]` Listeners y lecturas de Firestore devuelven `[]`, `null` o defaults ante errores de red/permisos sin avisar a la UI (Medio)
- [x] `[ERR-13]` `ticketStorageService.uploadAttachment` incrusta imágenes `< 2MB` como `data:` URI y silencia fallo de `FileReader` (Medio)
- [x] `[ERR-14]` Pérdida de contexto en rutas `aiRoutes.ts` (HTTP 400 genérico) y `catch {}` sin log en componentes de detalle (Bajo)

## 1. Alcance Auditado
- Directorios/archivos analizados:
  - `src/services/` (`peerBalanceService.ts`, `ticketService.ts`, `ticketCatalogService.ts`, `ticketCommentsService.ts`, `ticketDeployService.ts`, `ticketInReviewService.ts`, `ticketMaintenanceService.ts`, `ticketStorageService.ts`, `timeSessionService.ts`, `releaseReportService.ts`, `quickClipTicketService.ts`, `authService.ts`, `userService.ts`, `emailerService.ts`, `questionnaireService.ts`, `systemSettingsService.ts`, `checklistService.ts`)
  - `src/context/` (`AuthContext.tsx`)
  - `src/utils/` (`peerBalanceCalculations.ts`)
  - `src/components/` (`peer-balance/PeerBalanceMainView.tsx`, `dev-kanban/KanbanBoard.tsx`, `ticket-detail/sections/TicketDetailHeader.tsx`, `ticket-detail/sections/TicketChecklistSection.tsx`, `admin/ArchivedTicketsModal.tsx`, `ticket-form/SmartTicketCreator.tsx`, `emailer/EmailerMainView.tsx`, `time-tracking/TimeTrackingDashboard.tsx`)
  - `api/src/` (`middlewares/auth.ts`, `routes/aiRoutes.ts`, `routes/uploadRoutes.ts`, `services/geminiService.ts`, `services/resendService.ts`, `services/ticketEnrichService.ts`)
  - `functions/src/` (`triggers/ticketTriggers.ts`)
  - `mcp-server/src/` (`client/apiClient.ts`)

## 2. Resumen por Severidad
- Crítico: 3 | Alto: 6 | Medio: 4 | Bajo: 1

## 3. Hallazgos Detallados

### [ERR-01] Tasa de cambio EUR/CLP por defecto (`1035.0`) sin marcar ni avisar en cálculos financieros
- **Severidad:** Crítico
- **Tipo:** Fallback silencioso
- **Ubicación:** `src/services/peerBalanceService.ts` (L50, L81-L160) y `src/components/peer-balance/PeerBalanceMainView.tsx` (L37-L42, L75-L78)
- **Qué ocurre actualmente:**
  - En `peerBalanceService.ts` (L152-L159), si fallan `localStorage`, Firestore, `open.er-api.com` y `mindicador.cl`, `getExchangeRate()` retorna `DEFAULT_FALLBACK_EUR_CLP = 1035.0` dentro de `ExchangeRateInfo` sin ningún flag `isFallback: true` ni advertencia.
  - Además, `PeerBalanceMainView.tsx` (L37-L42) inicializa el estado `exchangeRate` con `1035.0` antes de resolver `getExchangeRate()`, y al recibir el resultado (L75-L78) no distingue si es una tasa real o estimada de respaldo. Todas las conversiones de `calculateNettingMatrix` y `calculatePerspectiveSummary` operan con ese valor fijo sin alertar al usuario.
- **Acción recomendada (para IA correctora):**
  - *Opción B (Hacer observable):* Añadir `isFallback?: boolean` y `warning?: string` a `ExchangeRateInfo`, registrar `console.warn` al retornar `DEFAULT_FALLBACK_EUR_CLP`, y mostrar un banner de advertencia visible en `PeerBalanceMainView.tsx` cuando `exchangeRate.isFallback` sea `true`.
- **Criterio de verificación:** Simular fallo de red (bloqueo de `open.er-api.com` y `mindicador.cl` sin caché) y verificar que `getExchangeRate()` retorna `isFallback: true` con `warning`, registra `console.warn` y la UI muestra un aviso claro de tasa estimada.

---

### [ERR-02] Persistencia financiera en `peerBalanceService` oculta fallos de Firestore devolviendo éxito
- **Severidad:** Crítico
- **Tipo:** Fallback silencioso
- **Ubicación:** `src/services/peerBalanceService.ts` (L206-L212, L284-L291, L374-L379, L389-L394)
- **Qué ocurre actualmente:**
  - `createTransaction` (L284-L291), `updateTransaction` (L374-L379) y `deleteTransaction` (L389-L394) persisten primero en `localStorage` y envuelven la operación de Firestore (`setDoc`/`deleteDoc`) en un `try/catch` que únicamente ejecuta `console.warn(...)` y retorna normalmente (`return id` o `void`).
  - El usuario y la UI asumen que la transacción monetaria quedó guardada/saldada/eliminada en la nube, pero solo existe en el navegador local y se perderá o desincronizará frente a otros usuarios.
  - En `subscribeTransactions` (L206-L208), un error de permisos en `onSnapshot` solo emite `console.warn` y mantiene datos locales potencialmente obsoletos.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Propagar el error de Firestore en `createTransaction`, `updateTransaction` y `deleteTransaction` (y notificar errores de suscripción mediante callback `onError`), o implementar cola de sincronización explícita visible en la UI si se requiere modo offline.
- **Criterio de verificación:** Simular error de permisos en Firestore al crear o saldar una transacción y comprobar que la operación rechaza la promesa y la UI muestra un mensaje de error en lugar de confirmar éxito.

---

### [ERR-03] Perfil de fallback en `AuthContext` asigna rol/estado sintético ante fallo de sincronización
- **Severidad:** Crítico
- **Tipo:** Fallback silencioso
- **Ubicación:** `src/context/AuthContext.tsx` (L63-L66) y `src/services/authService.ts` (L74-L88)
- **Qué ocurre actualmente:**
  - En `AuthContext.tsx` (L63-L66), si `authService.syncUserProfile(user)` falla (ej. error de red o Firestore), el `catch` llama `setCurrentUser(authService.buildFallbackProfile(user))`.
  - `buildFallbackProfile` (L74-L88) fabrica un `UserProfile` en memoria con `role: isDevAdmin ? 'dev' : 'user'` y `status: isDevAdmin ? 'approved' : 'pending'`. Un usuario aprobado queda bloqueado en pantalla de "Pendiente de aprobación" sin saber que falló la red, mientras que `DEV_ADMIN_EMAIL` recibe perfil `'dev'` local sin validar Firestore.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Eliminar `buildFallbackProfile` como sustituto silencioso; exponer un estado `profileSyncError` en `AuthContext` y renderizar una vista de error con opción de reintentar sincronización.
- **Criterio de verificación:** Simular fallo de lectura en `users/{uid}` durante `syncAuthUser` y verificar que `AuthContext` expone el error explícitamente en lugar de asignar un perfil sintético `'pending'` o `'dev'`.

---

### [ERR-04] Middleware `authenticate` asigna rol por defecto sin verificar estado y oculta errores 500 como 401
- **Severidad:** Alto
- **Tipo:** Fallback silencioso | Pérdida de contexto
- **Ubicación:** `api/src/middlewares/auth.ts` (L53-L69, L87-L92)
- **Qué ocurre actualmente:**
  - Cuando se autentica vía Bearer JWT y el documento `users/{uid}` no existe en Firestore (L63-L69), el middleware asigna por defecto `userRole = 'user'` (o `'dev'` para `DEV_ADMIN_EMAIL`) sin verificar si el usuario está aprobado (`status === 'approved'`), permitiendo acceso a la API a usuarios no registrados o pendientes.
  - En el `catch (err: any)` global (L87-L92), cualquier excepción (incluyendo fallos de conexión a Firestore en `db.collection('users').doc(...).get()`) responde invariablemente `401 Unauthorized: Credenciales inválidas o expiradas`, perdiendo la distinción entre token inválido y fallo de servidor.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Rechazar con `403 Forbidden` si el usuario no existe o su `status !== 'approved'`, y separar el `try/catch` de `verifyIdToken` (`401`) del acceso a Firestore (`503`/`500`).
- **Criterio de verificación:** Probar con un JWT válido cuyo documento en `users` no exista o tenga `status: 'rejected'` y confirmar que responde `403`; simular fallo de Firestore y confirmar respuesta `500`/`503`.

---

### [ERR-05] `ticketService` y `timeSessionService` ocultan fallos de escritura en Firestore haciendo solo `console.warn`
- **Severidad:** Alto
- **Tipo:** Fallback silencioso
- **Ubicación:** `src/services/ticketService.ts` (L43-L49, L124-L126, L335-L337, L432-L434) y `src/services/timeSessionService.ts` (L114-L118, L131-L138, L162-L166, L189-L193, L200-L204)
- **Qué ocurre actualmente:**
  - En `ticketService.ts`, `updateTicketFields` (L43-L49), `updateTicketStatus` (L335-L337) y `removeAttachmentFromTicket` (L432-L434) capturan errores de Firestore con `console.warn(...)` y continúan actualizando `localStorage`, retornando sin error. `getNextTicketId` (L124-L126) también cae al contador local ante fallo de transacción en Firestore, arriesgando colisiones de IDs (`TCK-0001`).
  - En `timeSessionService.ts`, las 5 operaciones de escritura (`startTimer`, `stopTimer`, `addManualSession`, `updateSession`, `deleteSession`) capturan errores de Firestore con `console.warn` y retornan éxito tras modificar solo `localStorage`.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Cuando `isFirebaseConnected()` es `true` (o en `timeSessionService` siempre que Firestore esté activo), propagar los errores de escritura para que la UI muestre `toast.error` en lugar de confirmar un guardado falso.
- **Criterio de verificación:** Forzar un error de permisos en `updateDoc`/`setDoc` al cambiar el estado de un ticket o detener un temporizador y verificar que la promesa se rechaza y la UI notifica el fallo.

---

### [ERR-06] `ticketCatalogService` silencia errores con múltiples `catch {}` vacíos y desincroniza Firestore/localStorage
- **Severidad:** Alto
- **Tipo:** Catch vacío | Fallback silencioso
- **Ubicación:** `src/services/ticketCatalogService.ts` (L54, L81, L94, L104-L106, L124, L133, L139-L141, L161-L163, L207, L250-L252, L262, L283-L285, L294)
- **Qué ocurre actualmente:**
  - Existen 8 bloques `catch {}` completamente vacíos alrededor de `JSON.parse` y `localStorage.setItem` (L54, L81, L94, L124, L133, L207, L262, L294).
  - En `addCompany`, `deleteCompany`, `addSubSection` y `deleteSubSection`, los fallos de Firestore solo hacen `console.warn` y prosiguen actualizando `localStorage` y emitiendo eventos de éxito (`ticketator_subsections_updated`). Si falla `deleteCompany` en Firestore, la empresa desaparece localmente pero reaparece en otros clientes.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Propagar errores de Firestore en las mutaciones (`addCompany`, `deleteCompany`, `addSubSection`, `deleteSubSection`), y añadir `console.warn` en los parseos de `localStorage` para no ocultar datos corruptos.
- **Criterio de verificación:** Simular fallo de `deleteDoc` en `deleteCompany` y confirmar que la operación falla explícitamente sin emitir éxito ni ocultar la empresa solo en `localStorage`.

---

### [ERR-07] `geminiService` y `releaseReportService` devuelven fallbacks como éxito y persisten `blob:` URLs efímeras
- **Severidad:** Alto
- **Tipo:** Fallback silencioso
- **Ubicación:** `api/src/services/geminiService.ts` (L113-L115, L133-L136, L150-L163, L219-L225, L234-L245, L305, L312-L315, L342) y `src/services/releaseReportService.ts` (L62-L86, L98-L103, L113-L115, L142-L150, L170)
- **Qué ocurre actualmente:**
  - `processTicketWithGemini` y `generateReleaseNotesWithGemini` devuelven objetos de respaldo cuando falta `GEMINI_API_KEY` o fallan todos los modelos candidatos, sin `isFallback: true` ni `warning`. En `api/src/routes/aiRoutes.ts` (L94) se devuelve `{ success: true, ...result }`, haciendo pasar texto estático por análisis de IA.
  - `summarizeTicketText` (L133-L136) captura el error y devuelve el string `"Error generando resumen con IA: ..."` como resultado normal (HTTP 200 en `aiRoutes.ts` L36).
  - `releaseReportService.uploadPdf` (L98-L103) ante error de Firebase Storage retorna `URL.createObjectURL(pdfBlob)` (`blob:...`), URL temporal que solo funciona en la pestaña actual y se persiste rota en Firestore.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* En `uploadPdf`, propagar el error (nunca retornar `blob:` URL para persistencia); en `summarizeTicketText`, lanzar el error para devolver HTTP 500/502.
  - *Opción B (Hacer observable):* En `generateReleaseNotesWithGemini` y `releaseReportService.generateWithAI`, incluir `isFallback: true` y `warning` en el payload y mostrar un aviso en la UI cuando las notas no provengan de Gemini.
- **Criterio de verificación:** Simular fallo de Firebase Storage en `uploadPdf` y verificar que lanza error en lugar de devolver `blob:`; simular fallo de Gemini en `/api/v1/ai/release-notes` y verificar presencia de `isFallback: true` y aviso en UI.

---

### [ERR-08] `resendService` y `ticketEnrichService` silencian fallos de envío de email y marcan `creationNotificationSent: true`
- **Severidad:** Alto
- **Tipo:** Fallback silencioso
- **Ubicación:** `api/src/services/resendService.ts` (L34-L37, L69-L78) y `api/src/services/ticketEnrichService.ts` (L143-L145, L222-L233)
- **Qué ocurre actualmente:**
  - `sendEmailNotification` devuelve `null` si falta `RESEND_API_KEY` (L34-L37) o si falla `resend.emails.send` (L75-L78), y tampoco lanza error cuando `data.error` viene informado (L69-L71).
  - En `ticketEnrichService.ts` (L222-L233), se llama `await sendEmailNotification(...)` ignorando su retorno `null` o `data.error`, y a continuación se actualiza `creationNotificationSent: true` en Firestore (dentro de un `catch` vacío L231-L233). Un ticket queda marcado como notificado aunque el correo nunca se haya enviado.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Hacer que `sendEmailNotification` retorne `{ sent: boolean; error?: string }` o lance excepción ante `data.error`/excepción, y en `processTicketAndEnrich` actualizar `creationNotificationSent: true` únicamente cuando `sent === true`.
- **Criterio de verificación:** Simular `data.error` en Resend o ausencia de `RESEND_API_KEY` y verificar que `creationNotificationSent` permanece `false` y el fallo queda registrado con trazabilidad.

---

### [ERR-09] `dispatchQuickClipTicket` ejecuta creación y subida en IIFE desacoplada sin notificación de error al usuario
- **Severidad:** Alto
- **Tipo:** Async sin control
- **Ubicación:** `src/services/quickClipTicketService.ts` (L15-L76)
- **Qué ocurre actualmente:**
  - `dispatchQuickClipTicket` reserva `ticketId` y retorna de inmediato mientras ejecuta `uploadVideo`, `uploadAttachment` y `createTicket` dentro de `void (async () => { ... })()`.
  - Si falla `uploadVideo` o `createTicket`, el único `catch (bgErr)` (L71-L73) hace `console.error` y el usuario jamás se entera de que su clip/ticket no se creó. Además, si falla la miniatura (`catch (thumbErr)` L39-L41), se omite silenciosamente.
- **Acción recomendada (para IA correctora):**
  - *Opción B (Hacer observable):* Añadir callbacks `onError` / `onComplete` (conectados al `ToastContext` o gestor de subidas en background) para notificar al usuario si la subida o creación del ticket falla.
- **Criterio de verificación:** Simular fallo en `uploadVideo` durante un Quick Clip y verificar que el usuario recibe una notificación de error visible en la UI.

---

### [ERR-10] `KanbanBoard` carece de manejo de error en `handleDragEnd` y silencia fallos de carga de subsecciones
- **Severidad:** Medio
- **Tipo:** Async sin control | Fallback silencioso
- **Ubicación:** `src/components/dev-kanban/KanbanBoard.tsx` (L72-L88, L100-L103)
- **Qué ocurre actualmente:**
  - `handleDragEnd` (L81-L86) invoca `await ticketService.updateTicketStatus(...)` sin bloque `try/catch`; si la operación falla, se produce un rechazo de promesa no manejado sin feedback visual.
  - `loadCompanySubs` (L102) captura cualquier error con `.catch(() => { if (active) setConfiguredSubSections([]); })`, ocultando fallos de Firestore como si el proyecto no tuviera subsecciones.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback) / Opción B:* Envolver `updateTicketStatus` en `try/catch` mostrando `toast.error` si falla, y registrar `console.warn` + aviso en `loadCompanySubs`.
- **Criterio de verificación:** Forzar rechazo en `updateTicketStatus` al arrastrar una tarjeta y verificar que aparece un `toast.error` en pantalla.

---

### [ERR-11] `ticketMaintenanceService` marca `localStorage` como ejecutado incluso cuando falla la API de recordatorios
- **Severidad:** Medio
- **Tipo:** Fallback silencioso
- **Ubicación:** `src/services/ticketMaintenanceService.ts` (L66-L83)
- **Qué ocurre actualmente:**
  - Si `fetch(endpoint)` responde con error HTTP (`!res.ok`) o lanza una excepción capturada en L78-L80, el código continúa hasta la línea 82 y guarda `localStorage.setItem(LAST_REMINDER_CHECK_KEY, String(now))`, retornando `{ sentCount: 0 }`. Esto impide reintentar el envío de recordatorios durante 24 horas tras un fallo temporal.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback):* Actualizar `LAST_REMINDER_CHECK_KEY` únicamente dentro de `if (res.ok)` y propagar/marcar el error cuando la petición falle.
- **Criterio de verificación:** Simular respuesta `500` o error de red en `/api/v1/tickets/reminders/send` y verificar que `ticketator_last_client_reminders_check` no se actualiza.

---

### [ERR-12] Listeners y lecturas de Firestore devuelven `[]`, `null` o defaults ante errores de red/permisos sin avisar a la UI
- **Severidad:** Medio
- **Tipo:** Fallback silencioso
- **Ubicación:**
  - `src/services/ticketCommentsService.ts` (L259-L261, L288-L290, L307-L309)
  - `src/services/emailerService.ts` (L43-L52, L108-L117)
  - `src/services/questionnaireService.ts` (L52-L55, L67-L70, L83-L86)
  - `src/services/systemSettingsService.ts` (L43-L52, L82-L85)
- **Qué ocurre actualmente:**
  - Los `onSnapshot` y métodos `get*` de estos servicios capturan errores de Firestore y devuelven `[]`, `null` o `DEFAULT_SYSTEM_SETTINGS` sin propagar el error ni un indicador de fallo. La UI muestra estados vacíos ("Sin comentarios", "Sin clientes", "Cuestionario no encontrado") o tarifas por defecto indistinguibles de datos reales.
- **Acción recomendada (para IA correctora):**
  - *Opción B (Hacer observable):* Soportar un callback `onError` en suscripciones y devolver/propagar estado de error en lecturas críticas (como `systemSettingsService.getSettings` donde interviene `hourlyRateEur` o `questionnaireService.getQuestionnaireByToken`).
- **Criterio de verificación:** Simular error de permisos o índice en `subscribeComments` / `getQuestionnaireByToken` y confirmar que la UI muestra un estado de error de carga en lugar de "vacío/no encontrado".

---

### [ERR-13] `ticketStorageService.uploadAttachment` incrusta imágenes `< 2MB` como `data:` URI y silencia fallo de `FileReader`
- **Severidad:** Medio
- **Tipo:** Fallback silencioso | Catch vacío
- **Ubicación:** `src/services/ticketStorageService.ts` (L195-L211)
- **Qué ocurre actualmente:**
  - Cuando fallan Storage directo y el proxy backend, `uploadAttachment` convierte imágenes menores a 2 MB en `data:` URI base64 (`storagePath: 'data://...'`) y tiene un `catch (_) {}` vacío (L210) si falla `FileReader`. Esto puede superar el límite de 1 MB de documento en Firestore al guardar el ticket y oculta que la subida a Storage falló.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar fallback) o Opción B:* Reducir el umbral seguro para Firestore (< 400 KB) o exigir subida real, eliminar el `catch (_) {}` vacío logueando el error, y devolver un flag de advertencia si se usa `data://`.
- **Criterio de verificación:** Simular fallo en Storage + Backend para una imagen de 1.5 MB y verificar que no intenta persistir un payload > 1 MB silenciosamente en Firestore.

---

### [ERR-14] Pérdida de contexto en rutas `aiRoutes.ts` (HTTP 400 genérico) y `catch {}` sin log en componentes de detalle
- **Severidad:** Bajo
- **Tipo:** Pérdida de contexto
- **Ubicación:**
  - `api/src/routes/aiRoutes.ts` (L40-L42, L59-L61, L95-L97, L113-L115)
  - `src/components/ticket-detail/sections/TicketDetailHeader.tsx` (L119-L259)
  - `src/components/ticket-detail/sections/TicketChecklistSection.tsx` (L51-L102)
  - `src/components/admin/ArchivedTicketsModal.tsx` (L104-L112)
- **Qué ocurre actualmente:**
  - En `aiRoutes.ts`, todos los endpoints capturan cualquier error con `catch (err: any)` y responden `400` con `{ error: 'Error', message: err.message }` sin `console.error`, confundiendo errores de validación Zod con fallos internos del servidor.
  - En `TicketDetailHeader.tsx` y `TicketChecklistSection.tsx`, los bloques `catch {}` descartan la excepción original sin registrarla en consola antes de mostrar `toast.error(...)` genérico.
  - En `ArchivedTicketsModal.tsx` (L106-L111), `formatDate` envuelve `new Date(dateStr)` en `try/catch {}`, pero `new Date('invalid')` no lanza excepción sino que retorna `Invalid Date`.
- **Acción recomendada (para IA correctora):**
  - *Opción A (Eliminar pérdida de contexto):* En `aiRoutes.ts`, distinguir `ZodError` (400) de errores internos (500) con `console.error`; en los componentes UI, capturar `err` y hacer `console.error`; en `formatDate`, validar `Number.isNaN(d.getTime())`.
- **Criterio de verificación:** Enviar payload válido que provoque fallo interno en `aiRoutes.ts` y verificar respuesta `500` con log en servidor; pasar fecha inválida a `formatDate` y verificar que retorna `dateStr` en lugar de `"Invalid Date"`.

## 4. Priorización
1. **Dinero y cálculos financieros:** `[ERR-01]`, `[ERR-02]` (tasas de cambio EUR/CLP estimadas sin aviso y transacciones monetarias que simulan éxito tras fallar Firestore).
2. **Autenticación y permisos:** `[ERR-03]`, `[ERR-04]` (perfiles sintéticos en `AuthContext` y acceso API sin validar `status === 'approved'`).
3. **Integridad de datos persistidos y notificaciones:** `[ERR-05]`, `[ERR-06]`, `[ERR-07]`, `[ERR-08]`, `[ERR-09]` (escrituras de tickets/sesiones/catálogo que solo hacen `console.warn`, URLs `blob:` persistidas y emails fallidos marcados como enviados).
4. **Observabilidad en UI y mantenimiento:** `[ERR-10]`, `[ERR-11]`, `[ERR-12]`, `[ERR-13]`, `[ERR-14]`.
