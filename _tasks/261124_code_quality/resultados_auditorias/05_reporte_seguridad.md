# Reporte de Auditoría: Seguridad

## 0. Estado de Reparación
- [x] `[SEC-01]` SSRF en proxy de imágenes (`GET /api/v1/upload/image-proxy`) y descarga multimodal (`fetchImagePart`) (Crítico)
- [x] `[SEC-02]` IDOR en `PATCH /api/v1/tickets/:id` y falta de autorización en `/reminders/send` y `/ai/process-ticket` (Crítico)
- [x] `[SEC-03]` Acceso público irrestricto en `questionnaires` (Firestore/Storage) y subida sin aprobación en `tickets` (Storage) (Crítico)
- [x] `[SEC-04]` Lógica invertida en `revokeApiKey` permite revocar claves de administradores y escalada en `permissions` al crear API Keys (Alto)
- [x] `[SEC-05]` Falta de aislamiento multi-tenant en `firestore.rules` para `tickets` y `comments` (Alto)
- [x] `[SEC-06]` Riesgo de XSS por uso de `dangerouslySetInnerHTML` e `innerHTML` sin sanitización en Frontend (Alto)
- [x] `[SEC-07]` Path Traversal y falta de validación de tipo/extensión en `POST /api/v1/upload` (Alto)
- [x] `[SEC-08]` CORS abierto (`*`) en toda la API autenticada (Alto)
- [x] `[SEC-09]` Generación de tokens de cuestionarios con `Math.random()` en lugar de CSPRNG (Medio)
- [x] `[SEC-10]` Exposición de `err.message` interno en respuestas HTTP de la API (Medio)
- [x] `[SEC-11]` Inyección HTML en plantillas de correo transaccional (`ticketEnrichService` y `reminderService`) (Medio)
- [x] `[SEC-12]` API Key aceptada por query string (`?apiKey=`) y sesión SSE global compartida en `mcp-server` (Medio)
- [x] `[SEC-13]` Configuración de secretos en `.env.example` (`VITE_RESEND_API_KEY`) y despliegue sin Secret Manager (Bajo)

## 1. Alcance Auditado
- **Reglas e infraestructura:** `firestore.rules`, `storage.rules`, `storage_cors.json`, `.gitignore`, `.env.example`, `deploy.ps1`, `scripts/deploy-cloudrun.ps1`.
- **Backend API (`api/src/`):** `server.ts`, `config/firebase.ts`, `middlewares/auth.ts`, `routes/authRoutes.ts`, `routes/ticketRoutes.ts`, `routes/aiRoutes.ts`, `routes/uploadRoutes.ts`, `services/apiKeyService.ts`, `services/ticketService.ts`, `services/uploadService.ts`, `services/geminiService.ts`, `services/ticketEnrichService.ts`, `services/reminderService.ts`, `services/resendService.ts`, `api/test-key.ts`.
- **Cloud Functions (`functions/src/`) y MCP Server (`mcp-server/src/`):** `functions/src/index.ts`, `functions/src/triggers/emailerTriggers.ts`, `functions/test_gemini_key.js`, `mcp-server/src/index.ts`, `mcp-server/src/client/apiClient.ts`.
- **Frontend (`src/`):** `context/AuthContext.tsx`, `services/authService.ts`, `services/mcpAuthService.ts`, `services/questionnaireService.ts`, `services/emailerService.ts`, `components/admin/ReleaseNotesModal.tsx`, `components/emailer/EmailPreviewCard.tsx`, `components/emailer/EmailerMainView.tsx`, `utils/pdfReportGenerator.ts`, `utils/emailerHtmlTemplate.ts`, `utils/markdownUtils.ts`.

## 2. Resumen por Severidad
- Crítico: 3 | Alto: 5 | Medio: 4 | Bajo: 1

---

## 3. Hallazgos Detallados

### [SEC-01] SSRF en proxy de imágenes (`GET /api/v1/upload/image-proxy`) y descarga multimodal (`fetchImagePart`)
- **Severidad:** Crítico
- **Categoría:** Validación/Inyección
- **Ubicación:** `api/src/routes/uploadRoutes.ts` (L57-L90), `api/src/services/geminiService.ts` (L28-L46, L172-L191)
- **Riesgo:**
  - `GET /api/v1/upload/image-proxy?url=...` realiza `fetch(parsedUrl.toString())` sobre cualquier URL `http:` o `https:` provista por el usuario, devolviendo el `Content-Type` y cuerpo binario sin restricciones. Un atacante autenticado puede sondear red interna, loopback (`127.0.0.1`), rangos privados (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) o endpoints de metadatos (`169.254.169.254`).
  - Asimismo, `fetchImagePart(url)` en `geminiService.ts` descarga sin validación cualquier `imageUrl` o `attachments[].url` recibida desde `POST /api/v1/ai/process-ticket`.
- **Acción recomendada (para IA correctora):**
  - Restringir las URLs permitidas mediante una *allowlist* estricta de hosts (por ejemplo, `firebasestorage.googleapis.com` y `storage.googleapis.com` del bucket del proyecto).
  - Validar resolución DNS previa y bloquear rangos privados, loopback, link-local y multicast; deshabilitar redirecciones automáticas (`redirect: 'manual'`) o revalidar el destino de cada redirect; imponer timeout y límite máximo de tamaño de respuesta.
- **Criterio de verificación:** Enviar `?url=http://169.254.169.254/latest/meta-data/` y `?url=http://127.0.0.1:4000/health` al endpoint `/api/v1/upload/image-proxy` y confirmar que responde `400`/`403` sin realizar la petición saliente.

---

### [SEC-02] IDOR en `PATCH /api/v1/tickets/:id` y falta de autorización en `/reminders/send` y `/ai/process-ticket`
- **Severidad:** Crítico
- **Categoría:** Auth/Authz
- **Ubicación:** `api/src/services/ticketService.ts` (L157-L187), `api/src/routes/ticketRoutes.ts` (L23-L30, L123-L134), `api/src/routes/aiRoutes.ts` (L69-L77)
- **Riesgo:**
  - `updateTicket` en `ticketService.ts` no llama a `getTicketById(user, ticketId)` ni verifica que `user` sea el autor o pertenezca a `current.companyName`. Cualquier usuario autenticado con rol `user` puede modificar (`title`, `description`, `companyName`, `assignedDevId`, etc.) o cerrar (`status: 'cerrado'`) tickets pertenecientes a otras empresas.
  - `POST /api/v1/tickets/reminders/send` solo exige `authenticate`, permitiendo que cualquier usuario cliente dispare el envío masivo de correos de recordatorio a todos los clientes del sistema.
  - `POST /api/v1/ai/process-ticket` acepta `ticketId` y `ticketData` arbitrarios de cualquier usuario autenticado sin verificar propiedad del ticket ni rol `dev`/`admin`, permitiendo sobreescribir el documento en Firestore y enviar correos a todos los desarrolladores.
- **Acción recomendada (para IA correctora):**
  - En `updateTicket`, invocar `await getTicketById(user, ticketId)` antes de actualizar y restringir los campos editables cuando `user.role === 'user'` (impidiendo cambiar `companyName`, `assignedDevId`, `assignedDevName`).
  - Crear un middleware `requireRole(['dev', 'admin'])` y aplicarlo a `POST /api/v1/tickets/reminders/send`, `POST /api/v1/ai/release-notes` y `POST /api/v1/ai/checklist`.
  - En `POST /api/v1/ai/process-ticket`, validar que el ticket exista y pertenezca al usuario/empresa (o exigir rol `dev`/`admin`) y leer los datos autoritativos desde Firestore en lugar de confiar en `req.body.ticketData`.
- **Criterio de verificación:** Autenticarse con un usuario `role: 'user'` de la empresa A e intentar `PATCH /api/v1/tickets/<id_empresa_B>`, `POST /api/v1/tickets/reminders/send` y `POST /api/v1/ai/process-ticket`; todos deben responder `403 Forbidden`.

---

### [SEC-03] Acceso público irrestricto en `questionnaires` (Firestore/Storage) y subida sin aprobación en `tickets` (Storage)
- **Severidad:** Crítico
- **Categoría:** Configuración | Auth/Authz
- **Ubicación:** `firestore.rules` (L139-L147), `storage.rules` (L5-L17)
- **Riesgo:**
  - `firestore.rules` L140 define `allow read: if true;` en `/questionnaires/{questionnaireId}`, permitiendo listar (`list`) y leer todos los cuestionarios de todos los clientes sin autenticación. Además, `allow update` (L143-L146) no verifica el `token` ni impide sobrescribir cuestionarios ya enviados (`status == 'submitted'`).
  - `storage.rules` L13-L17 permite `read: if true` y `write` sin autenticación ni restricción de `contentType` en `/questionnaires/{token}/{allPaths=**}`, habilitando alojamiento de archivos arbitrarios (HTML/JS/ejecutables) de hasta 25 MB.
  - `storage.rules` L5-L10 solo exige `request.auth != null` en `/tickets/{ticketId}/{allPaths=**}`, permitiendo a usuarios con `status == 'pending'` o `'rejected'` leer y subir archivos en cualquier ticket.
- **Acción recomendada (para IA correctora):**
  - En `firestore.rules` para `questionnaires`, reemplazar acceso directo público por Cloud Functions / API autenticada por token, o al menos denegar `list` (`allow get: if ...; allow list: if isDev();`) y bloquear `update` si `resource.data.status == 'submitted'`.
  - En `storage.rules`: restringir `/tickets/{ticketId}/...` a usuarios aprobados (vía custom claims o endpoint firmado de la API) y validar `request.resource.contentType.matches('image/.*|video/.*|audio/.*|application/pdf')`. Para `/questionnaires/{token}/...`, mover la subida y descarga al backend validando el token activo del cuestionario y el MIME type.
- **Criterio de verificación:** Usar el emulador de reglas de Firebase para confirmar que una petición no autenticada a `collection('questionnaires')` (`list`) es rechazada y que un usuario `pending` no puede leer ni escribir en `/tickets/...` de Storage.

---

### [SEC-04] Lógica invertida en `revokeApiKey` permite revocar claves de administradores y escalada en `permissions` al crear API Keys
- **Severidad:** Alto
- **Categoría:** Auth/Authz
- **Ubicación:** `api/src/services/apiKeyService.ts` (L124-L137), `api/src/routes/authRoutes.ts` (L31-L63)
- **Riesgo:**
  - En `revokeApiKey(keyId, userId)` (L131), la condición `if (userId && data.userId !== userId && data.role !== 'admin')` evalúa `data.role !== 'admin'` (el rol del propietario de la clave objetivo, no del solicitante). Cuando `data.role === 'admin'`, la condición es falsa y cualquier usuario autenticado puede revocar las API Keys de un administrador.
  - En `POST /api/v1/auth/keys` (`authRoutes.ts` L31-L59), `createKeySchema` acepta `permissions: z.array(z.string()).optional()` del cliente y lo pasa directo a `createApiKeyForUser`, permitiendo que un usuario `role: 'user'` cree una clave con `permissions: ['*']`.
- **Acción recomendada (para IA correctora):**
  - Pasar el `AuthenticatedUser` completo a `revokeApiKey(keyId, req.user!)` y validar `if (data.userId !== currentUser.id && currentUser.role !== 'dev' && currentUser.role !== 'admin') throw ...`.
  - Ignorar o validar estrictamente `permissions` en `POST /api/v1/auth/keys` contra una lista permitida según `req.user!.role`.
- **Criterio de verificación:** Intentar revocar una API Key perteneciente a un usuario `admin` desde otro usuario `user` y comprobar que responde `403`; intentar crear una API Key con `permissions: ['*']` como `user` y comprobar que se rechaza o se asignan solo permisos de cliente.

---

### [SEC-05] Falta de aislamiento multi-tenant en `firestore.rules` para `tickets` y `comments`
- **Severidad:** Alto
- **Categoría:** Auth/Authz
- **Ubicación:** `firestore.rules` (L77-L85)
- **Riesgo:**
  - La regla `allow read, create, update: if isApproved();` otorga a cualquier usuario aprobado (incluidos clientes externos de distintas empresas) acceso directo de lectura y escritura sobre todos los documentos de `tickets` y `comments` en Firestore mediante el SDK cliente. El aislamiento por `companyName` / `authorId` solo se aplica en la UI/API, por lo que puede eludirse consultando Firestore directamente.
- **Acción recomendada (para IA correctora):**
  - Restringir `tickets` y `comments` en `firestore.rules` para que los usuarios no `dev` solo puedan leer/actualizar tickets donde `resource.data.authorId == request.auth.uid` o `resource.data.companyName == userData().companyName`, y al crear exijan `request.resource.data.authorId == request.auth.uid`.
  - Proteger notas internas (`isInternal == true`) en `comments` para que solo `isDev()` pueda leerlas o crearlas.
- **Criterio de verificación:** En pruebas con el emulador de Firestore, verificar que un usuario aprobado de la empresa A recibe `PERMISSION_DENIED` al intentar leer o actualizar un ticket de la empresa B.

---

### [SEC-06] Riesgo de XSS por uso de `dangerouslySetInnerHTML` e `innerHTML` sin sanitización en Frontend
- **Severidad:** Alto
- **Categoría:** XSS
- **Ubicación:** `src/components/admin/ReleaseNotesModal.tsx` (L716, L733, L753), `src/utils/pdfReportGenerator.ts` (L114), `src/components/emailer/EmailPreviewCard.tsx` (L208), `src/components/emailer/EmailerMainView.tsx` (L604)
- **Riesgo:**
  - `ReleaseNotesModal.tsx` inyecta cadenas de `summary`, `improvements` y `bugFixes` (derivadas de títulos/descripciones de tickets y respuestas de IA) mediante `dangerouslySetInnerHTML` sin escape ni sanitización HTML.
  - `pdfReportGenerator.ts` construye HTML con interpolación directa de `t.id`, `t.title`, `t.category`, `options.projectName` y lo asigna a `container.innerHTML` en el DOM del navegador.
  - `EmailPreviewCard.tsx` y `EmailerMainView.tsx` renderizan HTML almacenado (`lastReportHtml`) con `dangerouslySetInnerHTML` sin sanitizar.
  - Un ticket o respuesta manipulada con etiquetas `<img src=x onerror=...>` o `<svg onload=...>` puede ejecutar JavaScript arbitrario en la sesión autenticada de desarrolladores/administradores.
- **Acción recomendada (para IA correctora):**
  - Instalar `dompurify` (`@types/dompurify`) y sanitizar cualquier HTML antes de pasarlo a `dangerouslySetInnerHTML` o `innerHTML`, o bien renderizar con componentes React / `ReactMarkdown` sin HTML crudo.
  - Escapar entidades HTML (`&`, `<`, `>`, `"`, `'`) en toda interpolación de texto dentro de `pdfReportGenerator.ts` y `emailerHtmlTemplate.ts`.
- **Criterio de verificación:** Insertar `<img src=x onerror="window.__xss=1">` en el título de un ticket de prueba y verificar al previsualizar Release Notes y generar PDF que la etiqueta se escapa/elimina y no se ejecuta código JS.

---

### [SEC-07] Path Traversal y falta de validación de tipo/extensión en `POST /api/v1/upload`
- **Severidad:** Alto
- **Categoría:** Path Traversal | Validación/Inyección
- **Ubicación:** `api/src/routes/uploadRoutes.ts` (L21-L51), `api/src/services/uploadService.ts` (L23-L40)
- **Riesgo:**
  - `uploadFileToStorage` construye `storagePath` concatenando `params.ticketId` y `params.originalName` (`tickets/${ticketId}/..._${cleanFileName}`) sin sanitizar secuencias `..`, `/` o `\`. Un cliente puede enviar `ticketId = "../../otra_ruta"` o `originalName = "../../archivo.html"` para escribir fuera del prefijo esperado del ticket.
  - No se valida `file.mimetype` ni extensión contra una lista blanca de formatos multimedia/documentos permitidos.
- **Acción recomendada (para IA correctora):**
  - Validar `ticketId` con expresión regular estricta (`/^[a-zA-Z0-9_-]{1,64}$/`), extraer `path.basename(originalName)` y reemplazar cualquier carácter fuera de `[a-zA-Z0-9._-]` por `_`.
  - Validar `mimeType` y extensión contra una *allowlist* (imágenes, vídeo, audio, PDF/texto) y verificar autorización sobre `ticketId` antes de subir.
- **Criterio de verificación:** Enviar `ticketId=../admin` o `filename=../../evil.html` a `POST /api/v1/upload` y confirmar que el servidor rechaza con `400` o normaliza el nombre sin permitir navegación de rutas.

---

### [SEC-08] CORS abierto (`*`) en toda la API autenticada
- **Severidad:** Alto
- **Categoría:** Configuración
- **Ubicación:** `api/src/server.ts` (L17)
- **Riesgo:**
  - `app.use(cors());` configura `Access-Control-Allow-Origin: *` globalmente para todas las rutas autenticadas (`/api/v1/auth`, `/api/v1/tickets`, `/api/v1/ai`, `/api/v1/upload`), permitiendo que cualquier sitio web malicioso realice peticiones cross-origin desde el navegador de un usuario si llegara a filtrarse un token o existir soporte de credenciales.
- **Acción recomendada (para IA correctora):**
  - Configurar `cors({ origin: allowedOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE'] })` leyendo los orígenes permitidos desde variable de entorno (`CORS_ALLOWED_ORIGINS`, por ejemplo `https://ticketator.web.app,https://ticketator.firebaseapp.com` y `http://localhost:5173` solo en desarrollo).
- **Criterio de verificación:** Realizar una petición `OPTIONS` o `GET` con cabecera `Origin: https://evil.example` a la API y verificar que no devuelve `Access-Control-Allow-Origin: *` ni el origen no autorizado.

---

### [SEC-09] Generación de tokens de cuestionarios con `Math.random()` en lugar de CSPRNG
- **Severidad:** Medio
- **Categoría:** Configuración | Auth/Authz
- **Ubicación:** `src/services/questionnaireService.ts` (L27-L35)
- **Riesgo:**
  - `generateToken()` genera el token de acceso público de los cuestionarios usando `Math.random()`, que no es criptográficamente seguro, y con una longitud de 16 caracteres sobre un alfabeto de 30 símbolos.
- **Acción recomendada (para IA correctora):**
  - Reemplazar `Math.random()` por `crypto.getRandomValues(new Uint8Array(24))` (codificado en hex o base64url) para garantizar impredecibilidad criptográfica y mayor entropía.
- **Criterio de verificación:** Revisar `generateToken()` confirmando el uso exclusivo de `crypto.getRandomValues` o `crypto.randomUUID()` y longitud >= 24 bytes aleatorios.

---

### [SEC-10] Exposición de `err.message` interno en respuestas HTTP de la API
- **Severidad:** Medio
- **Categoría:** Logs sensibles | Configuración
- **Ubicación:** `api/src/routes/authRoutes.ts` (L27, L61, L77), `api/src/routes/ticketRoutes.ts` (L28, L59, L75, L104, L132, L145, L167), `api/src/routes/aiRoutes.ts` (L26), `api/src/routes/uploadRoutes.ts` (L48)
- **Riesgo:**
  - Múltiples rutas devuelven `message: err.message` directamente en respuestas `500`/`400`/`403`. Ante fallos de Firestore, Gemini, Multer o red, pueden filtrarse rutas internas, nombres de colecciones, índices o detalles del entorno al cliente.
- **Acción recomendada (para IA correctora):**
  - Centralizar un middleware de errores en Express que registre el detalle completo en servidor (`console.error`) y devuelva mensajes genéricos en errores `5xx` (`"Error interno del servidor"`), exponiendo únicamente mensajes controlados para errores de validación (`ZodError`) o negocio.
- **Criterio de verificación:** Provocar una excepción interna en un servicio (por ejemplo fallo de Firestore) y confirmar que la respuesta HTTP `500` no incluye `err.message` interno ni trazas.

---

### [SEC-11] Inyección HTML en plantillas de correo transaccional (`ticketEnrichService` y `reminderService`)
- **Severidad:** Medio
- **Categoría:** Validación/Inyección | XSS
- **Ubicación:** `api/src/services/ticketEnrichService.ts` (L157-L202), `api/src/services/reminderService.ts` (L13-L80)
- **Riesgo:**
  - `buildNewTicketNotificationHtml` y `buildClientReminderEmailHtml` interpolan `finalTitle`, `finalDescription`, `finalCompanyName`, `rawTicket.authorName`, `rawTicket.videoUrl` y `rawTicket.imageUrl` directamente en el HTML del correo sin escapar caracteres especiales ni validar que las URLs usen esquema `https://`. Esto permite inyectar marcado HTML arbitrario o enlaces `javascript:`/`http:` maliciosos en correos corporativos enviados a desarrolladores y clientes.
- **Acción recomendada (para IA correctora):**
  - Implementar un helper `escapeHtml(str)` para todo texto interpolado y validar que `videoUrl`/`imageUrl` comiencen por `https://` antes de insertarlos en atributos `href`.
- **Criterio de verificación:** Pasar `title: "<a href='https://phishing.test'>Click</a>"` y `videoUrl: "javascript:alert(1)"` a las funciones generadoras de HTML y verificar que el resultado escapa las etiquetas y omite URLs no `https:`.

---

### [SEC-12] API Key aceptada por query string (`?apiKey=`) y sesión SSE global compartida en `mcp-server`
- **Severidad:** Medio
- **Categoría:** Logs sensibles | Auth/Authz
- **Ubicación:** `mcp-server/src/index.ts` (L41-L67)
- **Riesgo:**
  - `GET /sse` acepta `req.query.apiKey` (L50), lo que expone la API Key en logs de acceso HTTP (Cloud Run / proxies), historial y cabeceras `Referer`.
  - Además, `let transport: SSEServerTransport | null = null;` es una variable única compartida a nivel de servidor: si dos clientes se conectan simultáneamente por SSE, el segundo sobrescribe el `transport` del primero y `POST /message` carece de validación propia de sesión/API Key.
- **Acción recomendada (para IA correctora):**
  - Aceptar la API Key únicamente por cabecera (`X-API-Key` o `Authorization: Bearer`), rechazando conexiones sin credencial válida antes de abrir el stream SSE.
  - Almacenar los transportes en un `Map<string, SSEServerTransport>` indexado por `sessionId` y validar la autenticación en `POST /message`.
- **Criterio de verificación:** Conectar a `/sse?apiKey=...` y verificar que se rechaza; abrir dos sesiones SSE concurrentes y confirmar que los mensajes de cada sesión no se cruzan.

---

### [SEC-13] Configuración de secretos en `.env.example` (`VITE_RESEND_API_KEY`) y despliegue sin Secret Manager
- **Severidad:** Bajo
- **Categoría:** Secretos | Configuración
- **Ubicación:** `.env.example` (L10), `scripts/deploy-cloudrun.ps1` (L69-L93), `api/test-key.ts` (L18)
- **Riesgo:**
  - `.env.example` incluye `VITE_RESEND_API_KEY=`; cualquier variable con prefijo `VITE_` se incrusta en el bundle público del frontend si se define en `.env`. Aunque no se referencia actualmente en `src/`, induce a error operativo.
  - `scripts/deploy-cloudrun.ps1` inyecta `RESEND_API_KEY` y `GEMINI_API_KEY` como variables de entorno planas en Cloud Run (`--set-env-vars`) en lugar de vincularlas desde Secret Manager (`--set-secrets`).
  - `api/test-key.ts` imprime `rawKey` por stdout en pruebas locales.
- **Acción recomendada (para IA correctora):**
  - Eliminar `VITE_RESEND_API_KEY` de `.env.example`.
  - Migrar `RESEND_API_KEY` y `GEMINI_API_KEY` a Google Cloud Secret Manager usando `--set-secrets` en `deploy-cloudrun.ps1` / `deploy-cloudrun.sh`.
- **Criterio de verificación:** Confirmar que `.env.example` no contiene variables secretas con prefijo `VITE_` y que la configuración de Cloud Run referencia secretos mediante `Secret Manager`.

---

## 4. Plan de Remediación
1. **Crítico — `[SEC-01]`:** Implementar allowlist de dominios, bloqueo de IPs privadas/metadata y límites de tamaño/redirección en `uploadRoutes.ts` (`/image-proxy`) y `geminiService.ts` (`fetchImagePart`).
2. **Crítico — `[SEC-02]`:** Añadir verificación de propiedad/empresa en `ticketService.updateTicket` y exigir rol `dev`/`admin` en `/tickets/reminders/send` y `/ai/process-ticket` (leyendo datos desde Firestore).
3. **Crítico — `[SEC-03]`:** Cerrar `allow read: if true` y escritura anónima sin validación en `firestore.rules` (`questionnaires`) y `storage.rules` (`questionnaires` y `tickets`), exigiendo `isApproved()` y validación de MIME types.
4. **Alto — `[SEC-04]`:** Corregir la comprobación de rol en `revokeApiKey` usando el usuario solicitante y restringir `permissions` en `POST /api/v1/auth/keys`.
5. **Alto — `[SEC-05]`:** Aplicar aislamiento por `authorId`/`companyName` y protección de comentarios `isInternal` directamente en `firestore.rules`.
6. **Alto — `[SEC-06]`:** Sanitizar con `DOMPurify` todo uso de `dangerouslySetInnerHTML` y escapar HTML en `pdfReportGenerator.ts` y `emailerHtmlTemplate.ts`.
7. **Alto — `[SEC-07]`:** Validar `ticketId`, sanitizar `originalName` (`path.basename` + regex) y aplicar allowlist de MIME types en `uploadService.ts`.
8. **Alto — `[SEC-08]`:** Restringir `cors()` en `api/src/server.ts` a los orígenes explícitos del frontend.
9. **Medio — `[SEC-09]`:** Reemplazar `Math.random()` por `crypto.getRandomValues` en `questionnaireService.generateToken`.
10. **Medio — `[SEC-10]`:** Estandarizar respuestas de error en la API para no exponer `err.message` interno en errores `5xx`.
11. **Medio — `[SEC-11]`:** Escapar HTML y validar esquema `https:` en `ticketEnrichService.ts` y `reminderService.ts`.
12. **Medio — `[SEC-12]`:** Eliminar soporte de `?apiKey=` en query string y aislar sesiones SSE por `sessionId` en `mcp-server/src/index.ts`.
13. **Bajo — `[SEC-13]`:** Limpiar `VITE_RESEND_API_KEY` de `.env.example` y migrar secretos de Cloud Run a Secret Manager.
