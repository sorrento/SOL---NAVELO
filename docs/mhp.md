desplegar api y mcp en cloud run
```bash
npm run deploy:cloudrun
```

.\deploy.ps1 -OnlyFunctions

🌐 Endpoints Públicos de Producción
1. Ticketator API (Cloud Run)
URL Base: https://ticketator-api-zlkwvwa5la-uc.a.run.app
Ruta Base API: https://ticketator-api-zlkwvwa5la-uc.a.run.app/api/v1
Health Check: https://ticketator-api-zlkwvwa5la-uc.a.run.app/health
Respuesta verificada: {"status":"ok", "uptime": 277, ...}
2. Ticketator MCP Server (Cloud Run - SSE)
URL Base: https://ticketator-mcp-zlkwvwa5la-uc.a.run.app
Endpoint SSE: https://ticketator-mcp-zlkwvwa5la-uc.a.run.app/sse
Health Check: https://ticketator-mcp-zlkwvwa5la-uc.a.run.app/health
Respuesta verificada: {"status":"ok", "transport":"sse"}

---

## 🔌 Configuración para clientes MCP externos (Claude Desktop, Cursor, Antigravity)

Para que cualquier usuario o amigo pruebe el servidor MCP de producción desde su casa **sin clonar el repositorio ni compilar nada**:

### Configuración JSON (`mcp_config.json` / `claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "ticketator": {
      "url": "https://ticketator-mcp-zlkwvwa5la-uc.a.run.app/sse?apiKey=tk_tu_api_key_aqui"
    }
  }
}
```
> **Nota:** Sustituir `tk_tu_api_key_aqui` por una API key válida de Ticketator. Cada solicitud autenticará y ejecutará las operaciones respetando los permisos de dicho usuario.