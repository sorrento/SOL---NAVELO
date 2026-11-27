import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import express, { Request } from 'express';
import crypto from 'crypto';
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

function extractApiKeyFromHeaders(req: Request): string | null {
  const xApiKey = req.headers['x-api-key'];
  if (typeof xApiKey === 'string' && xApiKey.trim()) {
    return xApiKey.trim();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) return token;
  }

  return null;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startSSE() {
  const app = express();
  const sessions = new Map<string, { transport: SSEServerTransport; apiKey: string }>();

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', transport: 'sse' });
  });

  app.get('/sse', async (req, res) => {
    const apiKey = extractApiKeyFromHeaders(req);
    if (!apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'API Key requerida en cabecera X-API-Key o Authorization: Bearer.'
      });
    }

    const server = createServer();
    const client = new TicketatorApiClient({ apiKey });

    registerTicketatorTools(server, () => client);

    const transport = new SSEServerTransport('/message', res);
    sessions.set(transport.sessionId, { transport, apiKey });

    res.on('close', () => {
      sessions.delete(transport.sessionId);
    });

    await server.connect(transport);
    console.log(`[Ticketator MCP] Cliente SSE conectado (sessionId: ${transport.sessionId}).`);
  });

  app.post('/message', async (req, res) => {
    const apiKey = extractApiKeyFromHeaders(req);
    if (!apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'API Key requerida en cabecera X-API-Key o Authorization: Bearer.'
      });
    }

    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session) {
      return res.status(404).json({ error: 'NotFound', message: 'Sesión SSE no encontrada o expirada.' });
    }

    if (!constantTimeEquals(apiKey, session.apiKey)) {
      return res.status(403).json({ error: 'Forbidden', message: 'API Key no corresponde a la sesión.' });
    }

    await session.transport.handlePostMessage(req, res);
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
