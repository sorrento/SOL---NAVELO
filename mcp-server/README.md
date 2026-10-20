# Servidor MCP de Ticketator

Servidor oficial de **Model Context Protocol (MCP)** para Ticketator. Permite que asistentes de IA (Claude Desktop, Cursor, Antigravity) interactúen con tickets, comentarios y tareas en nombre de un usuario específico mediante su **Personal API Key**.

---

## 1. Modos de Ejecución

### Modo A: `stdio` (Recomendado para uso local con Claude Desktop / Cursor)
En este modo, tu cliente de IA ejecuta directamente el servidor como un subproceso local.

#### Configuración en Claude Desktop (`claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "ticketator": {
      "command": "node",
      "args": [
        "c:/Users/milen/Desktop/git26/SOL - TICKETATOR/mcp-server/dist/index.js"
      ],
      "env": {
        "TICKETATOR_API_URL": "http://localhost:4000/api/v1",
        "TICKETATOR_API_KEY": "tk_tu_api_key_personal_aqui"
      }
    }
  }
}
```

---

### Modo B: `SSE` (Para despliegue remoto en Cloud Run)
Arranca un servidor HTTP que emite eventos Server-Sent Events (SSE) en streaming.

```bash
MCP_TRANSPORT=sse MCP_PORT=5050 npm start
```

Tu cliente remoto se conecta a:
- URL de eventos: `https://tu-mcp.run.app/sse`
- Cabecera: `X-API-Key: tk_tu_api_key_personal_aqui`

---

## 2. Herramientas Disponibles (Tools)

| Herramienta | Descripción | Parámetros Clave |
| :--- | :--- | :--- |
| `get_my_profile` | Consulta qué usuario y rol están asociados a la API Key actual. | Ninguno |
| `list_tickets` | Busca y filtra tickets (por estado, prioridad, búsqueda de texto). | `status`, `search`, `priority`, `limit` |
| `get_ticket_details` | Consulta información completa y comentarios de un ticket. | `ticketId` |
| `create_ticket` | Crea un nuevo ticket en nombre del usuario. | `title`, `description`, `category`, `priority` |
| `update_ticket_status` | Transiciona el estado del ticket en el flujo de trabajo. | `ticketId`, `status` |
| `add_ticket_comment` | Publica una respuesta pública o nota interna. | `ticketId`, `content`, `isInternal` |
| `summarize_ticket_ai` | Genera un resumen inteligente del hilo del ticket con Gemini. | `ticketId` |
