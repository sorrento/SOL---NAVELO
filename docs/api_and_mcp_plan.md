# Plan Maestro: API REST Integral (Cloud Run Ready) y Servidor MCP con Roles para Ticketator

## 1. Visión General y Objetivos
El objetivo es implementar una **API REST moderna, tipada y modular** en Node.js/Express con TypeScript, preparada tanto para desarrollo local rápido como para despliegue serverless en **Google Cloud Run (con escala a 0 y coste cero en reposo)**.

La API actúa como el núcleo de lógica de negocio y seguridad utilizando `firebase-admin`, garantizando un modelo de seguridad **"On-Behalf-Of"** (las llamadas de los agentes se realizan en nombre del usuario correspondiente, respetando estrictamente sus roles y permisos).

Posteriormente se integrará un **servidor MCP (Model Context Protocol)** desacoplado que consumirá esta API REST utilizando la API Key personal de cada usuario, permitiendo a asistentes de IA (Claude Desktop, Cursor, Antigravity, etc.) interactuar con Ticketator de forma segura, auditada y limitada al rol del usuario.

---

## 2. Arquitectura del Sistema

```
┌────────────────────────────────────────────────────────┐
│               Clientes & Asistentes de IA              │
│   (Web Client, Claude Desktop, Cursor, Antigravity)   │
└──────────────┬──────────────────────────┬──────────────┘
               │                          │
   stdio / SSE (con User API Key)         │ HTTP (JWT / API Key)
               │                          │
               ▼                          │
┌──────────────────────────────┐          │
│     Ticketator MCP Server    │          │
│  (@modelcontextprotocol/sdk) │          │
└──────────────┬───────────────┘          │
               │                          │
               └──────────► ┌─────────────▼──────────────┐
                            │    Ticketator REST API     │
                            │  (Express + TypeScript)    │
                            │  [Local o Google Cloud Run]│
                            │  - Auth: Personal API Key  │
                            │  - RBAC: Roles & Permisos  │
                            │  - Audit: Actor trazado    │
                            └─────────────┬──────────────┘
                                          │
                                          ▼
                            ┌────────────────────────────┐
                            │    Firebase Admin SDK      │
                            │ - Firestore Database       │
                            │ - Firebase Auth            │
                            │ - Resend / Gemini AI       │
                            └────────────────────────────┘
```

---

## 3. Modelo de Seguridad y Roles: "On-Behalf-Of" (Actuar en nombre del usuario)

### 3.1. Esquema de API Key Personal
En Firestore se gestionará la colección `api_keys` vinculada a usuarios reales:

```typescript
interface ApiKeyDoc {
  id: string;              // Identificador de la clave
  keyHash: string;         // Hash SHA-256 de la API Key (nunca la clave en plano)
  prefix: string;          // Ej: tk_live_juan...
  userId: string;          // UID del usuario en Firebase Auth / users
  userEmail: string;       // Email del usuario
  userName: string;        // Nombre visible
  role: 'admin' | 'tecnico' | 'supervisor' | 'cliente';
  permissions: string[];   // Ej: ["tickets:read", "tickets:write", "comments:create"]
  isActive: boolean;
  createdAt: Date;
  lastUsedAt?: Date;
}
```

### 3.2. Contexto de Ejecución y Trazabilidad
Cuando un agente llama a la API con `X-API-Key`:
1. El middleware resuelve la clave y adjunta a `req.user` la identidad del usuario.
2. Si el usuario tiene rol `cliente`, el agente **no puede** cambiar estados internos, asignar técnicos ni ver notas privadas.
3. En cada acción (crear ticket, cambiar estado, añadir comentario), se registra en Firestore:
   ```json
   {
     "actorId": "usr_juan_perez",
     "actorName": "Juan Pérez",
     "actorRole": "tecnico",
     "actorType": "agent", // Indica que la acción fue ejecutada mediante su Agente/MCP
     "timestamp": "2026-10-20T11:40:00Z"
   }
   ```

---

## 4. Catálogo Exhaustivo de Endpoints REST (`/api/v1`)

### 4.1. Autenticación & Gestión de API Keys (`/api/v1/auth`)
- `GET /api/v1/auth/me`: Devuelve los datos del usuario autenticado (sea por Firebase JWT o por API Key), su rol y permisos vigentes.
- `POST /api/v1/auth/keys`: Generar una nueva API Key para el usuario en sesión (muestra el secreto una sola vez).
- `GET /api/v1/auth/keys`: Listar las API Keys activas del usuario (con prefijo, fecha de creación y último uso).
- `DELETE /api/v1/auth/keys/:id`: Revocar de inmediato una API Key.

### 4.2. Tickets (`/api/v1/tickets`)
- `GET /api/v1/tickets`: Búsqueda y filtrado avanzado (por estado, prioridad, proyecto, técnico asignado, texto, fechas, tags). Respeta permisos de rol (un cliente solo ve sus tickets).
- `GET /api/v1/tickets/:id`: Consulta detallada del ticket (incluye subtareas, campos dinámicos y metadata).
- `POST /api/v1/tickets`: Creación de tickets (valida campos obligatorios y dispara avisos si procede).
- `PATCH /api/v1/tickets/:id`: Edición general (título, descripción, prioridad, categoría).
- `PATCH /api/v1/tickets/:id/status`: Transición de estado en el flujo kanban.
- `PATCH /api/v1/tickets/:id/assign`: Asignación / reasignación de responsable técnico.
- `POST /api/v1/tickets/:id/archive`: Archivar ticket.
- `POST /api/v1/tickets/:id/unarchive`: Desarchivar ticket.
- `GET /api/v1/tickets/:id/history`: Historial completo de auditoría de modificaciones.

### 4.3. Comentarios y Notas (`/api/v1/tickets/:id/comments`)
- `GET /api/v1/tickets/:id/comments`: Comentarios del ticket (filtra notas internas si el usuario no tiene rol técnico/admin).
- `POST /api/v1/tickets/:id/comments`: Añadir comentario o nota interna (`isInternal: true/false`).
- `PATCH /api/v1/tickets/:id/comments/:commentId`: Modificar comentario propio.
- `DELETE /api/v1/tickets/:id/comments/:commentId`: Eliminar comentario (solo creador o admin).

### 4.4. Subtareas y Checklists (`/api/v1/tickets/:id/tasks`)
- `GET /api/v1/tickets/:id/tasks`: Listado de subtareas del ticket.
- `POST /api/v1/tickets/:id/tasks`: Crear subtarea.
- `PATCH /api/v1/tickets/:id/tasks/:taskId`: Modificar subtarea (completada, texto, orden).
- `DELETE /api/v1/tickets/:id/tasks/:taskId`: Eliminar subtarea.

### 4.5. Proyectos y Configuración (`/api/v1/projects` & `/api/v1/settings`)
- `GET /api/v1/projects`: Listar proyectos configurados en Ticketator.
- `POST /api/v1/projects`: Crear nuevo proyecto (solo admin/supervisor).
- `PATCH /api/v1/projects/:id`: Modificar proyecto o reglas de notificación.
- `GET /api/v1/settings`: Obtener estados, categorías, SLAs y configuraciones maestras.
- `PATCH /api/v1/settings`: Actualizar configuración del sistema (solo admin).

### 4.6. Usuarios y Técnicos (`/api/v1/users`)
- `GET /api/v1/users`: Directorio de técnicos y usuarios (según permisos).
- `GET /api/v1/users/:id`: Información de perfil y carga de tickets asignados.

### 4.7. Notificaciones y Emailer (`/api/v1/notifications` & `/api/v1/emails`)
- `POST /api/v1/emails/send`: Envío de email transaccional con Resend.
- `POST /api/v1/tickets/:id/notify`: Disparar notificación por email de actualización a los implicados.
- `GET /api/v1/notifications/logs`: Registro de avisos enviados.

### 4.8. Inteligencia Artificial (`/api/v1/ai`)
- `POST /api/v1/ai/summarize-ticket`: Resumen estructurado del historial del ticket con Gemini.
- `POST /api/v1/ai/suggest-reply`: Generar borrador de respuesta técnica según el contexto.
- `POST /api/v1/ai/classify`: Clasificación automática de severidad y proyecto sugerido.

---

## 5. Servidor MCP (Model Context Protocol)

El servidor MCP residirá en `mcp-server/` y se conectará como cliente HTTP hacia la API REST pasando la `X-API-Key` del usuario.

### 5.1. Configuración por Usuario en Clientes de IA
El usuario configurará su cliente (ej. Claude Desktop o Antigravity) indicando su clave personal:
```json
{
  "mcpServers": {
    "ticketator": {
      "command": "node",
      "args": ["c:/Users/.../SOL - TICKETATOR/mcp-server/dist/index.js"],
      "env": {
        "TICKETATOR_API_URL": "http://localhost:4000/api/v1",
        "TICKETATOR_API_KEY": "tk_live_mi_clave_personal_aqui"
      }
    }
  }
}
```

### 5.2. Tools del Servidor MCP
1. `list_tickets`: Filtrar y buscar tickets (respetando los permisos del usuario de la API Key).
2. `get_ticket_details`: Ver información completa de un ticket con comentarios y tareas.
3. `create_ticket`: Crear un nuevo ticket en nombre del usuario.
4. `update_ticket_status`: Cambiar estado de un ticket.
5. `assign_ticket`: Asignar ticket a un técnico.
6. `add_comment`: Escribir comentario público o nota interna.
7. `manage_task`: Crear o marcar completada una subtarea de la checklist.
8. `ai_summarize_ticket`: Pedir resumen inteligente del ticket.
9. `send_ticket_notification`: Forzar envío de email a los interesados.

---

## 6. Estructura de Carpetas

```
SOL - TICKETATOR/
├── api/                             # Backend API REST (Express + TypeScript)
│   ├── Dockerfile                   # Listo para Google Cloud Run
│   ├── .dockerignore
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── src/
│   │   ├── config/                  # Firebase Admin, Resend, Gemini
│   │   ├── middlewares/             # auth (API Key + JWT), rbac (roles), errors
│   │   ├── routes/                  # tickets, comments, projects, users, ai, auth
│   │   ├── controllers/             # Manejadores de rutas HTTP
│   │   ├── services/                # Lógica de Firestore, emails y reglas de negocio
│   │   ├── types/                   # Modelos, DTOs y schemas Zod
│   │   └── server.ts                # App Express y arranque
│   └── tests/
├── mcp-server/                      # Servidor MCP (@modelcontextprotocol/sdk)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── src/
│   │   ├── client/                  # Cliente HTTP Axios/Fetch hacia la API
│   │   ├── tools/                   # Implementación de herramientas MCP
│   │   ├── resources/               # Recursos URI para IA
│   │   └── index.ts                 # Entrada stdio MCP
│   └── README.md                    # Guía para Claude Desktop / Cursor / Antigravity
├── docs/
│   ├── api_and_mcp_plan.md          # Este documento
│   └── opciones_arquitectura_api_mcp.md
```

---

## 7. Fases de Ejecución

### Fase 1: Base de la API REST y Modelo de Autenticación
1. Crear el subproyecto `api/` con Express, TypeScript y dependencias (`cors`, `helmet`, `zod`, `dotenv`).
2. Configurar inicialización de `firebase-admin` (mediante credenciales locales o variables de entorno).
3. Implementar el middleware de autenticación:
   - Validación de `Bearer <Firebase-JWT>`.
   - Validación de `X-API-Key` resolviendo el usuario, rol y permisos en Firestore (`api_keys`).
4. Implementar middleware de control de acceso basado en roles (`requireRole`, `requirePermission`).
5. Crear endpoint para generar y revocar API Keys (`/api/v1/auth/keys`).
6. Añadir `Dockerfile` listo para Google Cloud Run.

### Fase 2: Implementación de Endpoints Core de Negocio
1. **Tickets**: CRUD completo, filtros, paginación, cambio de estado y asignaciones con trazabilidad de autor.
2. **Comentarios & Subtareas**: CRUD con distinción de notas internas y permisos.
3. **Proyectos & Configuración**: Consulta y edición de proyectos y catálogos de sistema.
4. **Emails & Notificaciones**: Reutilización del servicio Resend existente.
5. **IA**: Integración de endpoints con Gemini para resumen y categorización.

### Fase 3: Pruebas y Validación de la API
1. Pruebas funcionales de endpoints con diferentes roles (admin vs técnico vs cliente).
2. Verificación de permisos y auditoría en Firestore.

### Fase 4: Servidor MCP
1. Crear subproyecto `mcp-server/` con `@modelcontextprotocol/sdk`.
2. Conectar el cliente HTTP del MCP a la API REST usando `TICKETATOR_API_KEY`.
3. Mapear todas las herramientas MCP a los endpoints correspondientes.
4. Probar la integración local en stdio con un agente de IA.

---

## 8. Siguientes Pasos
Una vez aprobado este plan:
1. Iniciar **Fase 1**: Crear la carpeta `api/`, inicializar dependencias e implementar la autenticación por API Key vinculada a roles de usuario.
