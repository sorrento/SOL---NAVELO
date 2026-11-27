# Reporte de Auditoría: Arquitectura y Capas

## 0. Estado de Reparación
- [x] `[ARQ-01]` God Service monolítico en `src/services/ticketService.ts` (Crítico)
- [x] `[ARQ-02]` Componentes UI monolíticos (*God Components*) de >1.100 líneas (Crítico)
- [x] `[ARQ-03]` Llamada HTTP directa (`fetch`) y fallback de negocio dentro de componente UI (Alto)
- [x] `[ARQ-04]` Monolito de Cloud Functions en `functions/src/index.ts` (Alto)
- [x] `[ARQ-05]` Orquestación de tareas de mantenimiento, migraciones y creación de entidad en `src/App.tsx` (Alto)
- [x] `[ARQ-06]` Acceso directo a Firebase Storage en ruta Express y duplicación con Cloud Functions (Medio)
- [x] `[ARQ-07]` Acoplamiento directo de `AuthContext.tsx` con `firebase/auth` y `localStorage` (Medio)
- [x] `[ARQ-08]` Utilidades en `src/utils/` acopladas a UI (React/Lucide) y a DOM/`fetch` (Medio)
- [x] `[ARQ-09]` Servicio fachada no-op (`src/services/emailService.ts`) importado desde UI (Bajo)

## 1. Alcance Auditado
- **Directorios/archivos analizados:**
  - Frontend: `src/` (`App.tsx`, `context/`, `services/`, `components/`, `hooks/`, `utils/`, `types/`, `config/`).
  - Backend Cloud Functions: `functions/src/` (`index.ts`, `gemini_service.ts`, `resend_service.ts`, `prompts.ts`).
  - Backend Express API: `api/src/` (`server.ts`, `routes/`, `services/`, `middlewares/`, `config/`, `types/`).
  - Servidor MCP: `mcp-server/src/` (`index.ts`, `tools/`, `client/`).
- **Excluidos:** `node_modules/`, `dist/`, `functions/lib/`, `package-lock.json`, `_tasks/`, `docs/`, `scripts/`.

## 2. Mapa Actual de Capas (Resumen Breve)
- **Presentación / UI (`src/components/`, `src/context/`, `src/hooks/`, `src/App.tsx`):** Componentes React organizados por feature (`ticket-detail`, `ticket-form`, `dev-kanban`, `questionnaire`, `time-tracking`, `peer-balance`, `emailer`, `admin`). En general delegan en `src/services/`, pero existen fugas puntuales (`fetch` directo en UI, `firebase/auth` en `AuthContext`, orquestación de mantenimiento en `App.tsx`) y varios componentes superan las 1.100–2.000 líneas concentrando subcomponentes, estado complejo y formateo.
- **Servicios Frontend (`src/services/`):** Actúan como capa de acceso a datos (Firestore, Storage, Cloud Functions HTTP, API REST propia y APIs externas) y lógica de aplicación. No hay imports invertidos desde `services/` hacia `components/` o `context/`, ni ciclos de importación en ninguno de los cuatro paquetes. Sin embargo, `ticketService.ts` concentra demasiadas responsabilidades en un solo objeto.
- **Utilidades y Tipos (`src/utils/`, `src/types/`):** `types/` define modelos y constantes de dominio; `utils/` mezcla lógica pura (`ticketFlow.ts`, `slaUtils.ts`, `inReviewTimeUtils.ts`) con helpers de UI (`statusIcons.tsx`, iconos de `fileUtils.ts`) y operaciones de navegador (`fetch`/DOM/Canvas en `fileUtils.ts`).
- **Backends (`functions/src/`, `api/src/`, `mcp-server/src/`):** `api/src/` separa rutas, middlewares y servicios salvo en `uploadRoutes.ts`; `mcp-server/src/` delega en `apiClient.ts`; `functions/src/index.ts` concentra casi toda la superficie de triggers y endpoints en un único archivo.

## 3. Radiografía del Stack, Esquema e Idoneidad (Diagnóstico Estratégico)

> *Nota para la IA correctora: Esta sección es un diagnóstico informativo de plataforma y stack. **No** contiene hallazgos `[ARQ-XX]` ejecutables; cualquier cambio de base de datos, nube o topología requiere decisión humana previa.*

### 3.1. Stack Tecnológico Detectado
- **Frontend SPA (`package.json`, `index.html`, `src/styles/index.css`):**
  - **Lenguaje y Build:** TypeScript `^5.5.3` + Vite `^5.4.2`.
  - **UI y Estilos:** React `^18.3.1`, CSS plano con variables CSS (`src/styles/index.css`), iconos `lucide-react`, drag-and-drop `@hello-pangea/dnd`, Markdown (`react-markdown` + `remark-gfm`), generación PDF/capturas (`jspdf`, `html2canvas`).
  - **Estado:** React Context + estado local en componentes (sin Redux/Zustand).
  - **SDKs directos en cliente:** `firebase ^10.13.1` (Auth, Firestore, Storage) y `@google/generative-ai ^0.24.1`.
- **Backend Serverless (`functions/package.json`, `functions/src/index.ts`):**
  - Node.js 22 + TypeScript `^5.3.3` sobre `firebase-functions ^5.0.0` y `firebase-admin ^12.0.0`.
  - Librerías: `resend` (emails) y `@google/generative-ai ^0.17.1`.
  - Rol actual *(actualizado 2026-11-27)*: exclusivamente **7 triggers de eventos de Firestore** (`ticketTriggers.ts`, `userTriggers.ts`, `emailerTriggers.ts`); sin endpoints HTTP ni proxy de Storage.
- **Backend API REST (`api/package.json`, `api/src/server.ts`):**
  - Node.js + TypeScript `^5.5.3` + Express `^4.19.2` (preparado para Cloud Run con endpoint `/health`).
  - Librerías: `firebase-admin ^12.0.0`, `helmet`, `cors`, `multer`, `zod`, `resend`, `@google/generative-ai ^0.17.1`.
- **Servidor MCP (`mcp-server/package.json`):**
  - TypeScript `^5.5.3` + `@modelcontextprotocol/sdk ^1.6.0` + Express `^4.19.2` + `zod` (soporte stdio y SSE).
- **Persistencia, Hosting y Auth (`firebase.json`, `src/config/firebase.ts`):**
  - **Base de datos:** Cloud Firestore (base nombrada `'ticketator'`, NoSQL documental).
  - **Almacenamiento:** Firebase Storage (bucket `gs://ticketator`).
  - **Auth:** Firebase Authentication (proveedores Google y Microsoft OAuth).
  - **Hosting:** Firebase Hosting sirviendo `dist/`.

### 3.2. Esquema de Arquitectura Actual *(actualizado 2026-11-27 tras consolidación HTTP 5.2)*

```mermaid
flowchart LR
  User["Usuario (Navegador)"] --> Hosting["Firebase Hosting (React + Vite SPA)"]
  Hosting -->|"Auth (Google / MS)"| FAuth["Firebase Auth"]
  Hosting -->|"onSnapshot / getDocs directo"| Firestore[("Cloud Firestore\n(BD: ticketator)")]
  Hosting -->|"Subida directa"| Storage[("Firebase Storage\n(gs://ticketator)")]
  Hosting -->|"REST /api/v1/* (Bearer JWT)"| API["Express API / Cloud Run\n(api/)"]
  Firestore -->|"7 Triggers (onCreate / onUpdate)"| CF["Cloud Functions\n(functions/)"]
  CF -->|"Lectura / Enriquecimiento"| Firestore
  CF -->|"IA"| Gemini["Google Gemini API"]
  CF -->|"Emails"| Resend["Resend API"]
  ClientsExt["Clientes / Automatizaciones"] -->|"REST /api/v1/* (API Key)"| API
  MCP["Agentes IA"] -->|"MCP stdio/SSE"| MCPServer["MCP Server\n(mcp-server/)"]
  MCPServer -->|"HTTP"| API
  API -->|"firebase-admin"| Firestore
  API -->|"firebase-admin (Upload / Proxy)"| Storage
  API --> Gemini
  API --> Resend
```

### 3.3. Análisis de Idoneidad y Riesgos Potenciales
- **Idoneidad del modelo de datos (Firestore NoSQL vs. Relacional):**
  - **Fricción relacional:** El dominio maneja entidades muy relacionadas (`tickets`, subcolección `comments`, `users`, `companies`, `peer_transactions`, `deploy_batches`, `questionnaires`). En `src/services/ticketService.ts` (L1456, L2011) y `src/services/userService.ts` (L316) existen consultas que descargan la colección completa `collection(db, 'tickets')` e iteran subcolecciones `comments` en cliente (patrón N+1).
  - **Índices y consultas:** `firestore.indexes.json` está vacío (`"indexes": []`), lo que indica que las consultas complejas/filtros y ordenaciones combinadas se resuelven principalmente en memoria del cliente tras leer documentos. Para analítica, reportes de tiempos, neteo entre pares o filtros multi-campo crecientes, una base de datos relacional (p. ej. PostgreSQL) ofrecería *joins*, agregaciones e integridad referencial nativas.
- **Costes y consumo de lecturas/egress:**
  - **Listeners en tiempo real (`onSnapshot`):** Al menos 8 servicios (`ticketService.ts`, `emailerService.ts`, `peerBalanceService.ts`, `projectNotificationService.ts`, `questionnaireService.ts`, `systemSettingsService.ts`, `timeSessionService.ts`, `userService.ts`) mantienen suscripciones activas. Cada escritura en colecciones compartidas multiplica las lecturas facturadas a todos los clientes conectados.
  - **Proxies de binarios:** Tanto `ticketator_getImageProxy` / `ticketator_uploadFile` en `functions/src/index.ts` como `/api/v1/upload` en `api/src/routes/uploadRoutes.ts` hacen pasar archivos por cómputo (Cloud Functions / Express) en lugar de delegar todo en URLs firmadas directas hacia Storage, duplicando latencia, memoria y egress.
- **Latencias y despliegue regional:**
  - Las llamadas HTTP a Cloud Functions apuntan a `us-central1-artbpo.cloudfunctions.net` (`ticketService.ts`, `checklistService.ts`, `releaseReportService.ts`). Si el equipo o los clientes operan desde Europa o Sudamérica, las operaciones síncronas con IA (Gemini) suman latencia transatlántica y posibles *cold starts* de Cloud Functions.
- **Complejidad operativa (Triple Backend) y *Vendor Lock-in*:**
  - Mantener tres backends TypeScript independientes (`functions/`, `api/`, `mcp-server/`) con dependencias repetidas (`firebase-admin`, `resend`, `@google/generative-ai`) encarece el mantenimiento, el control de versiones de SDK (ej. `@google/generative-ai` en `0.24.1` en front vs. `0.17.1` en `functions/` y `api/`) y la gestión de secretos.
  - El acoplamiento directo del frontend a `firebase/firestore`, `firebase/storage` y `firebase/auth` dificulta pruebas de integración sin emuladores y ata la lógica de cliente al ecosistema Firebase.
- **Seguridad estructural por acceso directo a BD:**
  - Al consultar Firestore directamente desde el navegador, la autorización depende al 100% de `firestore.rules`. Actualmente `firestore.rules` (L5-L50) tiene `allow read, write: if true;` en todas las colecciones declaradas (ver detalle en la auditoría de seguridad `[05]`), lo que ilustra el riesgo de exponer la base de datos directamente sin una capa de API intermedia obligatoria.

## 4. Resumen por Severidad
- Crítico: 2 | Alto: 3 | Medio: 3 | Bajo: 1

## 5. Hallazgos Detallados

### [ARQ-01] God Service monolítico en `src/services/ticketService.ts`
- **Severidad:** Crítico
- **Ubicación:** `src/services/ticketService.ts` (L1-L2099)
- **Problema:** Un único módulo y objeto exportado (`ticketService`, L98-L2097) agrupa responsabilidades inconexas: generación transaccional de IDs (`getNextTicketId`, L100-L125), subida directa y proxy HTTP a Storage (`_uploadDirectToStorage`, `_uploadViaBackend`, `uploadVideo`, `uploadAttachment`, `uploadAudio`, L132-L380), CRUD y suscripción de tickets (`createTicket`, `subscribeTickets`, `archiveTicket`, `updateTicketStatus`, L382-L748), despliegue por lotes (`batchDeployTickets`, L749-L936), comentarios y aclaraciones (`addComment`, `submitClarificationRequest`, `answerClarificationRequest`, L937-L1317), catálogos de empresas y subsecciones (`getCompanies`, `addCompany`, `deleteCompany`, `getSubSections`, L1318-L1617), actualización de checklist/adjuntos (`addAttachmentsToTicket`, `updateTicketChecklist`, L1755-L1850), jobs automáticos disparados desde cliente (`autoCloseResolvedTickets`, `checkAndSendClientReminders`, L1853-L1927), tracking/backfill de tramos `en_revision` (`toggleInReviewPause`, `backfillHistoricalInReviewSegments`, L1930-L2076) y persistencia offline en `localStorage` (`getLocalTickets`, `getLocalComments`, L2078-L2096).
- **Impacto en mantenibilidad:** Cualquier cambio en almacenamiento, comentarios, catálogos o métricas de tiempo obliga a editar el mismo archivo de 2.099 líneas, dificultando pruebas unitarias aisladas y aumentando el riesgo de regresiones cruzadas.
- **Acción recomendada (para IA correctora):**
  1. Dividir `src/services/ticketService.ts` por responsabilidad en módulos cohesivos: `ticketStorageService.ts` (subidas directas/fallback), `ticketCommentsService.ts` (comentarios y aclaraciones), `ticketCatalogService.ts` (empresas y subsecciones), `ticketInReviewService.ts` (`computeNextInReviewFields`, `toggleInReviewPause`, `backfillHistoricalInReviewSegments`) y `ticketMaintenanceService.ts` (`autoCloseResolvedTickets`, `checkAndSendClientReminders`).
  2. Mantener en `ticketService.ts` únicamente el CRUD/suscripción principal de tickets (o re-exportar temporalmente los métodos extraídos como fachada para migrar consumidores sin romper imports).
- **Criterio de verificación:** `src/services/ticketService.ts` queda por debajo de ~400–500 líneas enfocado en operaciones core de tickets, y `npm run build` / `tsc --noEmit` pasan sin errores de tipos ni imports rotos.

### [ARQ-02] Componentes UI monolíticos (*God Components*) de >1.100 líneas
- **Severidad:** Crítico
- **Ubicación:**
  - `src/components/questionnaire/ClientQuestionnaireView.tsx` (L1-L2088)
  - `src/components/ticket-detail/CommentSection.tsx` (L1-L1851)
  - `src/components/dev-kanban/KanbanBoard.tsx` (L1-L1570)
  - `src/components/time-tracking/TimeTrackingDashboard.tsx` (L1-L1451)
  - `src/components/user-view/UserTicketList.tsx` (L1-L1254)
  - `src/components/ticket-detail/sections/TicketDetailHeader.tsx` (L1-L1200)
  - `src/components/ticket-detail/ClarificationModal.tsx` (L1-L1162)
- **Problema:** Siete componentes de presentación concentran entre 1.162 y 2.088 líneas cada uno, mezclando múltiples subcomponentes internos (por ejemplo `MarkdownText` en `ClientQuestionnaireView.tsx` L39-L75 o `TicketThumbnail` en `UserTicketList.tsx` L12-L100), lógica de formateo/transformación (como `formatDateTime` y `formatElapsed` en `KanbanBoard.tsx` L50-L82 o generación de Markdown en `ClarificationModal.tsx` L87-L120), estado local extenso y orquestación de mutaciones hacia servicios.
- **Impacto en mantenibilidad:** Dificulta la reutilización de subvistas, vuelve costoso localizar dónde ocurre cada interacción y complica el testing de lógica de filtrado, formateo o composición de mensajes sin montar toda la UI.
- **Acción recomendada (para IA correctora):**
  1. Extraer subcomponentes internos a archivos propios dentro de la carpeta de cada feature (ej. `TicketThumbnail.tsx`, `KanbanColumn.tsx`, `CommentItem.tsx`, `CommentComposer.tsx`).
  2. Mover funciones puras de formateo/generación (ej. `formatElapsed`, `formatBucketLabel`, construcción de Markdown de aclaraciones) a `src/utils/` o helpers locales de la feature.
  3. Extraer hooks de estado/acciones cuando un componente supere ~400 líneas de lógica (ej. filtros y drag-and-drop de `KanbanBoard`).
- **Criterio de verificación:** Cada archivo listado se reduce a componentes coordinadores o de sección manejables (<400–500 líneas) manteniendo el comportamiento visual y compilando con `npm run build`.

### [ARQ-03] Llamada HTTP directa (`fetch`) y fallback de negocio dentro de componente UI
- **Severidad:** Alto
- **Ubicación:** `src/components/ticket-detail/sections/TicketChecklistSection.tsx` (L104-L176, llamada `fetch` en L129-L139)
- **Problema:** El componente React `TicketChecklistSection` ejecuta directamente un `fetch` hacia la URL hardcodeada `https://us-central1-artbpo.cloudfunctions.net/ticketator_generateChecklistHttp` (L129-L139) e implementa en línea el algoritmo de extracción heurística de tareas por regex/longitud de línea (L145-L153).
- **Impacto en mantenibilidad:** Acopla la vista a un endpoint HTTP concreto y a reglas de parsing/fallback de negocio, impidiendo reutilizar o testear la generación de checklists fuera del componente.
- **Acción recomendada (para IA correctora):**
  1. Extraer la llamada HTTP a `ticketator_generateChecklistHttp` y el fallback heurístico de extracción de tareas a un servicio (ej. `src/services/checklistService.ts` o un módulo de IA en `src/services/`).
  2. Hacer que `TicketChecklistSection.tsx` solo invoque dicho servicio y gestione el estado de carga y feedback con `toast`.
- **Criterio de verificación:** `TicketChecklistSection.tsx` ya no contiene llamadas `fetch` ni URLs de `cloudfunctions.net`, y la generación de checklist sigue funcionando tanto con respuesta de Cloud Function como con fallback.

### [ARQ-04] Monolito de Cloud Functions en `functions/src/index.ts`
- **Severidad:** Alto
- **Ubicación:** `functions/src/index.ts` (L1-L1236)
- **Problema:** Un solo archivo define los 13 endpoints/triggers exportados de Firebase (`ticketator_onTicketCreated`, `ticketator_processTicketHttp`, `ticketator_generateReleaseNotesHttp`, `ticketator_generateChecklistHttp`, `ticketator_getImageProxy`, `ticketator_uploadFile`, `ticketator_onTicketUpdated`, `ticketator_onCommentCreated`, `ticketator_onUserCreated`, `ticketator_onUserUpdated`, `ticketator_onEmailerReportCreated`, `ticketator_sendClientRemindersHttp`, `ticketator_onDeployBatchCreated`), junto con acceso directo a Firestore (`db`), parsing multipart con Busboy y subida a Storage (L395-L500), lógica de negocio de recordatorios (L872-L1059) y plantillas HTML de email embebidas (L947-L1034).
- **Impacto en mantenibilidad:** Incrementa el acoplamiento entre triggers de dominios distintos (tickets, comentarios, usuarios, emailer, deploy batches, uploads) y vuelve riesgoso modificar cualquier trigger o plantilla HTML.
- **Acción recomendada (para IA correctora):**
  1. Modularizar `functions/src/` por dominio manteniendo los nombres exactos de exportación en `functions/src/index.ts`: `triggers/ticketTriggers.ts`, `triggers/userTriggers.ts`, `triggers/emailerTriggers.ts`, `http/aiEndpoints.ts`, `http/uploadEndpoint.ts`, `http/remindersEndpoint.ts` y `templates/reminderEmail.ts`.
  2. Dejar `functions/src/index.ts` como punto de inicialización de `firebase-admin`/Firestore y re-exportación de funciones.
- **Criterio de verificación:** `functions/src/index.ts` conserva exactamente los mismos 13 nombres exportados, y `npm run build` dentro de `functions/` compila sin errores.

### [ARQ-05] Orquestación de tareas de mantenimiento, migraciones y creación de entidad en `src/App.tsx`
- **Severidad:** Alto
- **Ubicación:** `src/App.tsx` (L46-L87 y L98-L165)
- **Problema:** El componente raíz `App` mezcla el enrutamiento/renderizado principal con tres responsabilidades ajenas a la vista: (1) disparo de jobs de auto-cierre y recordatorios dentro de `useEffect` (L57-L69); (2) ejecución de una migración de datos puntual hardcodeada para dos correos concretos (`'boss@npr.cl'` y `'bladerunner@npr.cl'`) controlada mediante `localStorage` (L72-L83); y (3) orquestación de subida de vídeo/miniatura en segundo plano y construcción completa del objeto `Ticket` en `handleQuickSaveFromPip` (L98-L165).
- **Impacto en mantenibilidad:** Sobrecarga el componente raíz con efectos secundarios de negocio y reglas de inicialización de tickets difíciles de probar o reutilizar desde otros flujos de creación.
- **Acción recomendada (para IA correctora):**
  1. Extraer los efectos periódicos de mantenimiento (y retirar o aislar la migración puntual ya ejecutada) a un hook/servicio dedicado (ej. `useDevMaintenanceTasks` o `maintenanceService.ts`).
  2. Mover la creación y subida en background de clips PiP (`handleQuickSaveFromPip`) a un caso de uso en `src/services/` o a un hook asociado a `useScreenRecorder`.
- **Criterio de verificación:** `App.tsx` no construye entidades `Ticket` ni contiene lógica de migración de usuarios en `useEffect`, limitándose a suscripciones de estado y composición de vistas.

### [ARQ-06] Acceso directo a Firebase Storage en ruta Express y duplicación con Cloud Functions
- **Severidad:** Medio
- **Ubicación:**
  - `api/src/routes/uploadRoutes.ts` (L4, L22-L80)
  - `functions/src/index.ts` (L441-L478)
- **Problema:** A diferencia de `api/src/routes/ticketRoutes.ts` (que delega en `api/src/services/ticketService.ts`), `uploadRoutes.ts` importa directamente `storage` de `../config/firebase.js` (L4), calcula rutas de almacenamiento por tipo (`video`, `audio`, `attachment`), escribe en el bucket `'ticketator'` y construye la URL de descarga dentro del handler Express (L36-L74). Esta misma lógica de rutas, metadata y URL está duplicada en `ticketator_uploadFile` dentro de `functions/src/index.ts` (L445-L478).
- **Impacto en mantenibilidad:** Cambios en la convención de rutas del bucket o en el formato de URL de descarga requieren editar dos archivos en paquetes distintos (`api/` y `functions/`), y la capa de rutas Express queda acoplada a detalles de Firebase Storage.
- **Acción recomendada (para IA correctora):**
  1. Extraer la lógica de subida de `api/src/routes/uploadRoutes.ts` a `api/src/services/uploadService.ts`, dejando la ruta únicamente para validación de Multer, extracción de parámetros y respuesta HTTP.
  2. Evaluar unificar el endpoint de subida fallback en un único backend o mantener la convención de rutas documentada en un solo lugar si ambos endpoints deben coexistir.
- **Criterio de verificación:** `api/src/routes/uploadRoutes.ts` ya no importa `storage` de `../config/firebase.js` y la compilación de `api/` (`npm run build`) pasa correctamente.

### [ARQ-07] Acoplamiento directo de `AuthContext.tsx` con `firebase/auth` y `localStorage`
- **Severidad:** Medio
- **Ubicación:** `src/context/AuthContext.tsx` (L2-L10, L43-L60, L66-L160)
- **Problema:** `AuthContext.tsx` importa directamente SDK y proveedores de `firebase/auth` (`signInWithPopup`, `signOut`, `onAuthStateChanged`, `setPersistence`, `browserLocalPersistence`) y `../config/firebase`, además de leer y escribir claves de `localStorage` para impersonación y modo mock en el propio proveedor de contexto React.
- **Impacto en mantenibilidad:** Mezcla estado de UI/React Context con detalles concretos del SDK de autenticación, dificultando sustituir o mockear el proveedor de autenticación en tests sin depender de Firebase Auth.
- **Acción recomendada (para IA correctora):**
  1. Crear `src/services/authService.ts` encapsulando `onAuthStateChanged`, `signInWithGoogle`, `signInWithMicrosoft`, `signOut` y la persistencia local de sesión/mock/impersonación.
  2. Consumir `authService` desde `AuthContext.tsx` eliminando los imports directos de `firebase/auth` y `../config/firebase`.
- **Criterio de verificación:** `src/context/AuthContext.tsx` no tiene imports de `firebase/auth` ni `../config/firebase`, y el flujo de login/logout/impersonación compila sin errores.

### [ARQ-08] Utilidades en `src/utils/` acopladas a UI (React/Lucide) y a DOM/`fetch`
- **Severidad:** Medio
- **Ubicación:**
  - `src/utils/fileUtils.ts` (L1-L10, L21-L107, L113-L170)
  - `src/utils/statusIcons.tsx` (L1-L35)
- **Problema:** `statusIcons.tsx` define componentes JSX de React con iconos de `lucide-react` dentro de `src/utils/`. Por su parte, `src/utils/fileUtils.ts` mezcla una función de presentación que retorna iconos `LucideIcon` y colores (`getFileTypeInfo`, L21-L107) con operaciones de red (`fetch`) y manipulación imperativa del DOM/Canvas (`downloadFileCleanly`, `copyImageToClipboard`, L113-L170).
- **Impacto en mantenibilidad:** Desdibuja la frontera entre utilidades puras independientes de framework (como `ticketFlow.ts` o `slaUtils.ts`) y helpers de interfaz/navegador.
- **Acción recomendada (para IA correctora):**
  1. Mover `src/utils/statusIcons.tsx` y `getFileTypeInfo` a `src/components/common/` (ej. `statusIcons.tsx` y `fileTypeBadge.ts`).
  2. Mantener en `src/utils/` utilidades puras o separar las acciones de navegador (`downloadFileCleanly`, `copyImageToClipboard`) en `src/utils/browserFileUtils.ts` sin dependencias de React/Lucide.
- **Criterio de verificación:** Ningún archivo en `src/utils/` importa `react` ni `lucide-react`, y los imports en componentes afectados se actualizan compilando sin errores.

### [ARQ-09] Servicio fachada no-op (`src/services/emailService.ts`) importado desde UI
- **Severidad:** Bajo
- **Ubicación:**
  - `src/services/emailService.ts` (L1-L23)
  - `src/components/ticket-detail/CommentSection.tsx` (L34)
  - `src/components/dev-kanban/KanbanBoard.tsx` (L6)
- **Problema:** `emailService` expone `notifyTicketCreated`, `notifyStatusChanged` y `notifyNewComment` que únicamente imprimen un `console.log` y devuelven éxito porque los envíos reales ocurren por triggers de Firestore en Cloud Functions; aun así, sigue siendo importado en componentes de UI.
- **Impacto en mantenibilidad:** Genera ruido arquitectónico y falsa expectativa de que el frontend controla el disparo de correos cuando en realidad es un efecto secundario del backend.
- **Acción recomendada (para IA correctora):**
  1. Verificar si quedan llamadas activas a `emailService` en componentes (`CommentSection.tsx`, `KanbanBoard.tsx` y otros consumidores) y eliminarlas junto con `src/services/emailService.ts`.
- **Criterio de verificación:** `src/services/emailService.ts` eliminado y cero referencias restantes en `src/` con build limpio.

## 6. Plan de Ejecución Sugerido (Lotes)
1. **Lote 1 (Bajo riesgo — Limpieza de fronteras simples):**
   - `[ARQ-09]` Eliminar `src/services/emailService.ts` y sus referencias en UI.
   - `[ARQ-08]` Reubicar `statusIcons.tsx` y la parte React/Lucide de `fileUtils.ts` hacia `src/components/common/`.
   - `[ARQ-03]` Extraer la llamada `fetch` y fallback heurístico de `TicketChecklistSection.tsx` a un servicio.
2. **Lote 2 (Riesgo medio — Desacoplamiento de raíz, auth y rutas backend):**
   - `[ARQ-07]` Extraer `authService.ts` desde `src/context/AuthContext.tsx`.
   - `[ARQ-05]` Extraer mantenimiento, migración y `handleQuickSaveFromPip` desde `src/App.tsx`.
   - `[ARQ-06]` Extraer `api/src/services/uploadService.ts` desde `api/src/routes/uploadRoutes.ts`.
3. **Lote 3 (Mayor alcance — Descomposición de monolitos):**
   - `[ARQ-01]` Dividir `src/services/ticketService.ts` por dominios usando fachada temporal si es necesario para no romper imports.
   - `[ARQ-04]` Modularizar `functions/src/index.ts` conservando exactamente los 13 exports actuales.
   - `[ARQ-02]` Fragmentar progresivamente los *God Components* (`ClientQuestionnaireView.tsx`, `CommentSection.tsx`, `KanbanBoard.tsx`, `TimeTrackingDashboard.tsx`, `UserTicketList.tsx`, `TicketDetailHeader.tsx`, `ClarificationModal.tsx`) empezando por subcomponentes internos y helpers puros.
