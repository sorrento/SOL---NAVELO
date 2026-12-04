# Navelo — Guía Rápida (Local, Despliegue y To Do's)

## 1. Lanzar en local

1. **Instalar dependencias** (si es la primera vez):
   ```powershell
   npm install
   ```
2. **Variables de entorno:**
   - Frontend: [.env](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/.env) (configurado para proyecto `artbpo`, base de datos `navelo` y bucket `navelo1`).
   - Backend / Gemini AI: [functions/.env](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/functions/.env) (añadir tu `GEMINI_API_KEY`; modelo por defecto `gemini-3.5-flash-lite`).
3. **Arrancar servidor de desarrollo:**
   ```powershell
   npm run dev
   ```
   - Por defecto abre en **Demo Mode** (con selector de roles `Owner` / `Tech Dept` / `Captain (Vessel)` en la cabecera).
   - Para poblar la base de datos `navelo` en Firestore con los 9 barcos y 7 tickets de ejemplo:
     ```powershell
     npm run seed
     ```
   - Para probar con Auth real de Firebase, pulsa `Firebase Login` en la cabecera (y como Admin podrás seguir suplantando roles/barcos desde `View As:`).
4. **Tests y compilación:**
   ```powershell
   npm test
   npm run build
   ```

---

## 2. Desplegar cada componente

### A. Frontend, Reglas y Cloud Functions (Firebase `artbpo` — aislado para Navelo)

Recursos configurados en [firebase.json](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/firebase.json) y [.firebaserc](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/.firebaserc):
- **Hosting:** `navelo` (`https://navelo.web.app`)
- **Firestore DB:** `navelo`
- **Storage Bucket:** `navelo1`
- **Functions codebase:** `navelo-codebase`

#### Despliegue completo automático (recomendado)
```powershell
npm run deploy
```
Ejecuta [deploy.ps1](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/deploy.ps1): corre los tests (`npm test`), compila frontend y `functions/`, y despliega `hosting:navelo`, `firestore`, `storage` y `functions:navelo-codebase` leyendo `GEMINI_API_KEY`, `RESEND_API_KEY` y (opcional) `RESEND_FROM_EMAIL` desde [functions/.env](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/functions/.env).

Opciones parciales de [deploy.ps1](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/deploy.ps1):
```powershell
.\deploy.ps1 -OnlyHosting     # Solo frontend
.\deploy.ps1 -OnlyFunctions   # Solo Cloud Functions
.\deploy.ps1 -SkipTests       # Omitir npm test antes de compilar
```

#### Despliegue manual paso a paso
1. **Compilar el frontend:**
   ```powershell
   npm run build
   ```
2. **Desplegar Hosting (Navelo):**
   ```powershell
   firebase deploy --only hosting:navelo --project artbpo
   ```
3. **Desplegar reglas de Firestore y Storage (si hay cambios):**
   ```powershell
   firebase deploy --only firestore,storage --project artbpo
   ```
4. **Desplegar Cloud Functions (usa [functions/.env](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/functions/.env)):**
   ```powershell
   firebase deploy --only functions:navelo-codebase --project artbpo
   ```

---

### B. API REST (`api/`) y MCP Server (`mcp-server/`) en Cloud Run

Se despliegan de forma independiente a Firebase usando `gcloud` mediante [scripts/deploy-cloudrun.ps1](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/scripts/deploy-cloudrun.ps1):

```powershell
# Desplegar ambos servicios (navelo-api + navelo-mcp)
npm run deploy:cloudrun

# Solo la API REST (navelo-api)
.\scripts\deploy-cloudrun.ps1 -OnlyApi

# Solo el servidor MCP SSE (navelo-mcp)
.\scripts\deploy-cloudrun.ps1 -OnlyMcp
```

- **Requisitos previos:** tener `gcloud` autenticado en el proyecto `artbpo` y creados los secretos `RESEND_API_KEY` y `GEMINI_API_KEY` en **GCP Secret Manager** (la API los monta como `:latest`).
- **Base de datos y Storage:** la API se conecta a Firestore `navelo` ([api/src/config/firebase.ts](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/api/src/config/firebase.ts)) y al bucket `navelo1` ([api/src/services/uploadService.ts](c:/Users/milen/Desktop/git26/SOL%20-%20NAVELO/api/src/services/uploadService.ts)).
- **Variables opcionales:** si existe `api/.env`, el script reenvía `GEMINI_MODEL`, `DEV_ADMIN_EMAIL` y `CORS_ALLOWED_ORIGINS`.

---

## 3. To Do's

- [ ] **Revisar la API (`api/`):** adaptar endpoints, CORS, variables de entorno (`navelo` DB / `navelo1` bucket) y rutas para Navelo antes de desplegar en Cloud Run.
- [ ] **Revisar el MCP (`mcp-server/`):** evaluar qué tools mantener o adaptar al dominio marítimo de Navelo (vessels, requests, quotes, 3-way handoffs) y actualizar su despliegue independiente.
- [ ] **Crear página de producto para NAVELO:** diseñar una landing page comercial/informativa de **NAVELO** (propuesta de valor para operadores STS, flujo 3-way Captain ↔ Owner ↔ Tech Dept, vídeo 60s + Gemini AI, cotizaciones multi-moneda y acceso a demo).
- [ ] **Notificaciones externas (post-demo):** activar alertas por Email (Resend) / WhatsApp / Push una vez validado el flujo con el cliente.

---

## 4. Referencia heredada (API y MCP en Cloud Run — pendiente de revisar para Navelo)

```bash
npm run deploy:cloudrun
```

```powershell
.\deploy.ps1 -OnlyFunctions
```

### Endpoints previos de Ticketator (referencia)
1. **API (Cloud Run):** `https://ticketator-api-zlkwvwa5la-uc.a.run.app` (`/api/v1`, `/health`)
2. **MCP Server (Cloud Run - SSE):** `https://ticketator-mcp-zlkwvwa5la-uc.a.run.app` (`/sse`, `/health`)

```json
{
  "mcpServers": {
    "ticketator": {
      "url": "https://ticketator-mcp-zlkwvwa5la-uc.a.run.app/sse?apiKey=tk_tu_api_key_aqui"
    }
  }
}
```
> **Nota:** Sustituir `tk_tu_api_key_aqui` por una API key válida. Revisar y migrar a servicio independiente de Navelo en el To Do correspondiente.
