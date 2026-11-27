# Reporte de Auditoría: Complejidad Innecesaria y Sobreingeniería

## 0. Estado de Reparación
- [x] `[CMP-01]` `ticketService` actúa como fachada monolítica con wrappers *pass-through* y lógica duplicada (Alto)
- [x] `[CMP-02]` `processTicketAndEnrich` monolítico en `functions` y `api` mezclando BD, IA y HTML inline (Alto)
- [x] `[CMP-03]` `ticketCommentsService.addComment` monolítico y actualización redundante en `answerClarificationRequest` (Alto)
- [x] `[CMP-04]` Componentes UI de 700-900 líneas con múltiples responsabilidades y estilos repetidos (Alto)
- [x] `[CMP-05]` Parámetro `skipCompanyPrediction` y carga de `knownCompanies` sin efecto real en `buildTriagePrompt` (Medio)
- [x] `[CMP-06]` Componente muerto `NewTicketForm.tsx` sin referencias en el repositorio (Medio)
- [x] `[CMP-07]` Middlewares `requireRole` y `requirePermission` exportados sin uso en `api` (Medio)
- [x] `[CMP-08]` `userService.syncAuthUser` con anidamiento profundo y migración puntual hardcodeada (Medio)
- [x] `[CMP-09]` Repetición interna de candidatos de modelo, limpieza JSON y fallbacks en `functions/src/gemini_service.ts` (Bajo)
- [x] `[CMP-10]` `peerBalanceService` mezcla persistencia, APIs externas y cálculos financieros repetidos (Bajo)

## 1. Alcance Auditado
- Directorios/archivos analizados:
  - Backend: `api/src/middlewares/auth.ts`, `api/src/routes/ticketRoutes.ts`, `api/src/services/geminiService.ts`, `api/src/services/ticketService.ts`, `api/src/services/ticketEnrichService.ts`, `api/src/services/reminderService.ts`, `functions/src/triggers/ticketTriggers.ts`, `functions/src/helpers/ticketHelpers.ts`, `functions/src/gemini_service.ts`, `mcp-server/src/tools/ticketTools.ts`.
  - Frontend servicios, hooks y utilidades: `src/services/ticketService.ts`, `src/services/ticketCommentsService.ts`, `src/services/userService.ts`, `src/services/peerBalanceService.ts`, `src/services/questionnaireService.ts`, `src/services/maintenanceService.ts`, `src/hooks/useScreenRecorder.ts`, `src/utils/inReviewTimeUtils.ts`, `src/utils/clarificationParser.ts`, `src/utils/markdownUtils.ts`.
  - Frontend componentes: `src/App.tsx`, `src/components/emailer/ReportSectionsEditor.tsx`, `src/components/admin/ReleaseNotesModal.tsx`, `src/components/admin/UserManagementModal.tsx`, `src/components/header/Header.tsx`, `src/components/ticket-detail/VideoTranscriptionModal.tsx`, `src/components/ticket-form/SmartTicketCreator.tsx`, `src/components/ticket-form/NewTicketForm.tsx`, `src/components/dev-kanban/BatchDeployModal.tsx`.

## 2. Resumen por Severidad
- Crítico: 0 | Alto: 4 | Medio: 4 | Bajo: 2

## 3. Hallazgos Detallados

### [CMP-01] `ticketService` actúa como fachada monolítica con wrappers *pass-through* y lógica duplicada
- **Severidad:** Alto
- **Tipo:** Indirección
- **Ubicación:** `src/services/ticketService.ts` (L55-60, L223-225, L227-375, L458-464)
- **Qué hace innecesariamente complejo el código:** `ticketService` re-exporta mediante spread cinco servicios distintos (`ticketStorageService`, `ticketCommentsService`, `ticketCatalogService`, `ticketDeployService`, `ticketInReviewService` en L56-60) y añade wrappers *pass-through* sin transformación ni validación propia: `deleteTicket` (L223-225, que solo llama a `ticketService.archiveTicket`) y `autoCloseResolvedTickets` (L458-460, que solo delega a `ticketMaintenanceService.autoCloseResolvedTickets`). Adicionalmente, `updateTicketStatus` (L227-375, 149 líneas) repite en dos ramas separadas (Firestore y `localStorage`) el cálculo de hitos SLA (`takenAt`, `firstResolvedAt`, `finalResolvedAt`), `waitingFor` y `inReviewSegments`.
- **Propuesta de simplificación (para IA correctora):** Eliminar los wrappers `deleteTicket` y `autoCloseResolvedTickets` actualizando sus puntos de llamada para usar directamente `archiveTicket` y `ticketMaintenanceService.autoCloseResolvedTickets`. Extraer un helper puro `buildStatusTransitionPatch(currentTicket, newStatus, actor, updatedAt)` para compartir el cálculo de campos entre la rama Firestore y la rama local.
- **Criterio de verificación:** Las transiciones de estado de tickets, el archivado, el cierre automático por inactividad y el cálculo de hitos SLA y `inReviewSegments` producen exactamente los mismos campos en Firestore y en modo local.

### [CMP-02] `processTicketAndEnrich` monolítico en `functions` y `api` mezclando BD, IA y HTML inline
- **Severidad:** Alto
- **Tipo:** Función monolítica
- **Ubicación:** `functions/src/helpers/ticketHelpers.ts` (L82-220) y `api/src/services/ticketEnrichService.ts` (L71-208)
- **Qué hace innecesariamente complejo el código:** En ambos archivos, `processTicketAndEnrich` supera las 135 líneas mezclando en un único bloque secuencial: comprobación de idempotencia en Firestore, consulta a la colección `companies`, invocación a `processTicketWithGemini`, actualización del documento del ticket y ensamblaje de un template HTML de ~40 líneas inline para `sendEmailNotification`.
- **Propuesta de simplificación (para IA correctora):** Dividir `processTicketAndEnrich` en funciones pequeñas con responsabilidad única: `isTicketAlreadyEnriched(ticketId)`, `loadKnownCompanies()`, `applyAiEnrichment(ticketId, rawTicket)` y `buildNewTicketNotificationHtml(ticketId, rawTicket, enrichedData)`.
- **Criterio de verificación:** Al crear un ticket nuevo, la idempotencia (`creationNotificationSent` / `aiProcessed`) sigue evitando reprocesados y el correo enviado por Resend conserva exactamente el mismo asunto, destinatarios, `cc` y contenido HTML.

### [CMP-03] `ticketCommentsService.addComment` monolítico y actualización redundante en `answerClarificationRequest`
- **Severidad:** Alto
- **Tipo:** Función monolítica
- **Ubicación:** `src/services/ticketCommentsService.ts` (L15-124, L178-256)
- **Qué hace innecesariamente complejo el código:** `addComment` (110 líneas) duplica la lógica de transición de estado, cálculo de `waitingFor`, `clientWaitTimeMs`, `takenAt`, `firstResolvedAt` y `finalResolvedAt` en dos bloques paralelos (Firestore L23-77 y `localStorage` L79-121). Además, `answerClarificationRequest` llama a `ticketCommentsService.addComment(newComment, 'abierto')` en L231 —operación que ya actualiza `activeClarification`, `status` y `updatedAt` en el ticket— y inmediatamente después vuelve a ejecutar `updateDoc` / `saveLocalTickets` en L233-253 escribiendo los mismos campos y disparando un segundo evento `ticketator_comment_added` en L255.
- **Propuesta de simplificación (para IA correctora):** Extraer un helper puro `buildTicketPatchForComment(currentTicket, comment, newStatus, now)` reutilizado por ambas ramas en `addComment`, y eliminar el bloque redundante L233-255 de `answerClarificationRequest` (asegurando que `addComment` persista `activeClarification` tanto en Firestore como en local).
- **Criterio de verificación:** Al responder una solicitud de aclaración, el comentario se guarda una sola vez, `status` cambia a `abierto`, `activeClarification` queda marcado como `answered` y `commentCount` se incrementa en 1.

### [CMP-04] Componentes UI de 700-900 líneas con múltiples responsabilidades y estilos repetidos
- **Severidad:** Alto
- **Tipo:** Función monolítica
- **Ubicación:** `src/components/emailer/ReportSectionsEditor.tsx` (903 líneas), `src/components/admin/ReleaseNotesModal.tsx` (879 líneas), `src/components/admin/UserManagementModal.tsx` (832 líneas), `src/components/header/Header.tsx` (755 líneas), `src/components/ticket-detail/VideoTranscriptionModal.tsx` (736 líneas), `src/components/ticket-form/SmartTicketCreator.tsx` (733 líneas)
- **Qué hace innecesariamente complejo el código:** Estos componentes concentran estado local, efectos de suscripción, lógica de negocio (por ejemplo `ReleaseNotesModal.handleGenerate` en L126-208, o los dos flujos de envío casi paralelos en `SmartTicketCreator.tsx` L350-503) y árboles JSX extensos con estilos inline repetidos (como los botones de navegación/acción en `Header.tsx` L199-500+).
- **Propuesta de simplificación (para IA correctora):** Extraer subcomponentes por sección o modal interno (ej. `HeaderActionButton`, `UserPreRegisterModal`, `ReleaseHistoryTab`, `ReportMilestonesSection`) y mover la construcción de payloads y llamadas compuestas a servicios/hooks dedicados.
- **Criterio de verificación:** Todas las vistas, modales, controles por rol y creación/edición de tickets o reportes mantienen el mismo comportamiento y apariencia visual.

### [CMP-05] Parámetro `skipCompanyPrediction` y carga de `knownCompanies` sin efecto real en `buildTriagePrompt`
- **Severidad:** Medio
- **Tipo:** Sobreingeniería
- **Ubicación:** `api/src/services/geminiService.ts` (L48-89), `api/src/services/ticketEnrichService.ts` (L97-124), `functions/src/helpers/ticketHelpers.ts` (L109-136)
- **Qué hace innecesariamente complejo el código:** `buildTriagePrompt` acepta `skipCompanyPrediction?: boolean` y `knownCompanies?: string[]`. Sin embargo, las dos ramas del ternario en `api/src/services/geminiService.ts` L59-64 instruyen exactamente lo mismo (no deducir ni adivinar la empresa y devolver siempre `null` en `"companyName"`), y la instrucción 3 en L85 fuerza `"companyName": null`. A pesar de ello, tanto `ticketEnrichService.ts` como `ticketHelpers.ts` siguen consultando la colección `companies` de Firestore para construir `knownCompanies` y pasarlo junto a `skipCompanyPrediction: true`.
- **Propuesta de simplificación (para IA correctora):** Eliminar `skipCompanyPrediction` y `knownCompanies` de `buildTriagePrompt` / `processTicketWithGemini`, así como la consulta innecesaria a `companies` en `ticketEnrichService.ts` y `ticketHelpers.ts` (si la empresa la define siempre el usuario).
- **Criterio de verificación:** `processTicketWithGemini` mantiene la misma salida (`title`, `description`, `transcription`, `category`, `priority`) y `companyName` sigue conservando el valor seleccionado por el usuario.

### [CMP-06] Componente muerto `NewTicketForm.tsx` sin referencias en el repositorio
- **Severidad:** Medio
- **Tipo:** Código muerto
- **Ubicación:** `src/components/ticket-form/NewTicketForm.tsx` (L1-154)
- **Qué hace innecesariamente complejo el código:** `NewTicketForm` es un formulario legado que fue sustituido por `SmartTicketCreator.tsx`. No se importa ni utiliza en ningún archivo de `src/` ni de `tests/`.
- **Propuesta de simplificación (para IA correctora):** Eliminar el archivo `src/components/ticket-form/NewTicketForm.tsx`.
- **Criterio de verificación:** `npm run build` y la verificación de tipos TypeScript (`tsc --noEmit`) pasan sin errores tras eliminar el archivo.

### [CMP-07] Middlewares `requireRole` y `requirePermission` exportados sin uso en `api`
- **Severidad:** Medio
- **Tipo:** Código muerto
- **Ubicación:** `api/src/middlewares/auth.ts` (L99-140)
- **Qué hace innecesariamente complejo el código:** `requireRole` (L99-114) y `requirePermission` (L119-140) fueron implementados y exportados de forma especulativa (YAGNI), pero ninguna ruta en `api/src/routes/` los importa ni invoca.
- **Propuesta de simplificación (para IA correctora):** Eliminar `requireRole` y `requirePermission` de `api/src/middlewares/auth.ts` (o aplicarlos explícitamente en las rutas que requieran restricción de rol/permiso si el contrato de la API lo exige).
- **Criterio de verificación:** Compilación de `api/` sin errores y pruebas de endpoints autenticados con JWT y `X-API-Key` funcionando igual.

### [CMP-08] `userService.syncAuthUser` con anidamiento profundo y migración puntual hardcodeada
- **Severidad:** Medio
- **Tipo:** Anidamiento profundo
- **Ubicación:** `src/services/userService.ts` (L29-154, L297-356) y `src/services/maintenanceService.ts` (L5-24, L48)
- **Qué hace innecesariamente complejo el código:** `syncAuthUser` (126 líneas) encadena tres flujos (usuario existente por UID, búsqueda en whitelist por email con borrado de documento temporal y alta como rechazado) con hasta 4 niveles de anidamiento (`if` dentro de `if` en L42-69). Por otro lado, `fixUserCommentsToUserRole` (L327, L345) incluye condiciones hardcodeadas a un usuario histórico (`cleanEmail === 'boss@npr.cl' && authorName.includes('julio')`), ejecutadas desde `runLegacyUserRoleMigration` en `maintenanceService.ts`.
- **Propuesta de simplificación (para IA correctora):** Dividir `syncAuthUser` en helpers privados planos con *early returns* (`syncExistingUserDoc`, `registerUserFromWhitelistOrReject`). Retirar `runLegacyUserRoleMigration` y las condiciones hardcodeadas de `fixUserCommentsToUserRole` si la migración ya se completó en producción.
- **Criterio de verificación:** El primer inicio de sesión y los inicios sucesivos para usuarios en whitelist, devs y no autorizados generan exactamente el mismo `UserProfile` en Firestore.

### [CMP-09] Repetición interna de candidatos de modelo, limpieza JSON y fallbacks en `functions/src/gemini_service.ts`
- **Severidad:** Bajo
- **Tipo:** Indirección
- **Ubicación:** `functions/src/gemini_service.ts` (L50-57, L122, L177-184, L220-263, L275-299)
- **Qué hace innecesariamente complejo el código:** Cada una de las tres funciones (`processTicketWithGemini`, `generateReleaseNotesWithGemini`, `generateChecklistWithGemini`) reconstruye localmente su array `modelCandidates` con `.filter(...)`, repite la expresión `.replace(/```json/...)` y `generateReleaseNotesWithGemini` duplica el objeto de fallback en L220-229 y L256-264.
- **Propuesta de simplificación (para IA correctora):** Extraer `TRIAGE_MODEL_CANDIDATES`, `CHECKLIST_MODEL_CANDIDATES`, `stripJsonCodeFences` y `buildReleaseNotesFallback` a nivel de módulo (siguiendo el mismo patrón que ya tiene `api/src/services/geminiService.ts`).
- **Criterio de verificación:** Las tres funciones devuelven la misma estructura JSON ante respuesta válida de Gemini o ante fallback sin `GEMINI_API_KEY`.

### [CMP-10] `peerBalanceService` mezcla persistencia, APIs externas y cálculos financieros repetidos
- **Severidad:** Bajo
- **Tipo:** Función monolítica
- **Ubicación:** `src/services/peerBalanceService.ts` (L65-542)
- **Qué hace innecesariamente complejo el código:** El servicio de 559 líneas agrupa persistencia dual (`localStorage` + Firestore), resolución de tipo de cambio con 5 niveles de fallback (`getExchangeRate` L76-155), gestión manual de listeners y dos métodos de cálculo (`calculateNettingMatrix` L395-460 y `calculatePerspectiveSummary` L465-541) que repiten el filtrado por divisa y la normalización `eur + clp / rate`.
- **Propuesta de simplificación (para IA correctora):** Mover `calculateNettingMatrix`, `calculatePerspectiveSummary` y `formatCurrencyAmount` a un módulo puro `src/utils/peerBalanceCalculations.ts` y extraer un helper `sumDirectedDebt(transactions, debtorId, creditorId, rateEurToClp)`.
- **Criterio de verificación:** Los saldos de la matriz de neteo y las vistas de perspectiva por socio muestran los mismos importes en EUR y CLP.

## 4. Priorización de Limpieza
1. `[CMP-06]` Eliminar `src/components/ticket-form/NewTicketForm.tsx` (riesgo nulo, elimina código muerto completo).
2. `[CMP-07]` Limpiar `requireRole` y `requirePermission` sin uso en `api/src/middlewares/auth.ts` (riesgo muy bajo).
3. `[CMP-05]` Eliminar `skipCompanyPrediction` y la consulta innecesaria a `companies` en `geminiService` / `ticketEnrichService` / `ticketHelpers` (riesgo bajo, simplifica flujo de triage).
4. `[CMP-03]` Eliminar la actualización redundante en `answerClarificationRequest` y extraer helper compartido en `ticketCommentsService.ts` (riesgo bajo-medio, reduce escrituras duplicadas).
5. `[CMP-09]` Unificar constantes y helpers internos en `functions/src/gemini_service.ts` (riesgo bajo).
6. `[CMP-01]` Eliminar wrappers *pass-through* y unificar cálculo de estado en `src/services/ticketService.ts` (riesgo medio).
7. `[CMP-02]` Dividir `processTicketAndEnrich` en `functions` y `api` en funciones pequeñas (riesgo medio).
8. `[CMP-08]` Aplanar `userService.syncAuthUser` con *early returns* y revisar migración legacy (riesgo medio).
9. `[CMP-10]` Extraer cálculos puros de `peerBalanceService.ts` (riesgo bajo-medio).
10. `[CMP-04]` Trocear los 6 componentes UI de 700-900 líneas en subcomponentes y hooks (mayor impacto en legibilidad, requiere pruebas visuales cuidadosas).
