import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import express from 'express';
import dotenv from 'dotenv';
import { TicketatorApiClient } from './client/apiClient.js';
import { registerTicketatorTools } from './tools/ticketTools.js';

dotenv.config();

const mode = process.env.MCP_TRANSPORT || 'stdio'; // 'stdio' o 'sse'
const ssePort = process.env.PORT || process.env.MCP_PORT || 8080;

function createServer(): Server {
  const server = new Server(
    {
      name: 'ticketator-mcp-server',
      version: '1.0.0'
    },
    {
      capabilities: {
        tools: {}
      }
    }
  );

  return server;
}

async function startStdio() {
  const server = createServer();
  const client = new TicketatorApiClient();

  registerTicketatorTools(server, () => client);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Ticketator MCP] Servidor iniciado en modo stdio.');
}

async function startSSE() {
  const app = express();
  let transport: SSEServerTransport | null = null;

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', transport: 'sse' });
  });

  app.get('/sse', async (req, res) => {
    const apiKey = (req.headers['x-api-key'] as string) || (req.query.apiKey as string);
    const server = createServer();
    const client = new TicketatorApiClient({ apiKey });

    registerTicketatorTools(server, () => client);

    transport = new SSEServerTransport('/message', res);
    await server.connect(transport);
    console.log('[Ticketator MCP] Cliente SSE conectado.');
  });

  app.post('/message', async (req, res) => {
    if (transport) {
      await transport.handlePostMessage(req, res);
    } else {
      res.status(400).send('No active SSE session');
    }
  });

  app.listen(ssePort, () => {
    console.log(`[Ticketator MCP] Servidor SSE escuchando en http://localhost:${ssePort}`);
    console.log(`Endpoint SSE: http://localhost:${ssePort}/sse`);
  });
}

if (mode === 'sse') {
  startSSE().catch(err => console.error('[MCP SSE Error]', err));
} else {
  startStdio().catch(err => console.error('[MCP Stdio Error]', err));
}
