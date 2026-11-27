import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import { globalErrorHandler } from './utils/errors.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

const defaultAllowedOrigins = [
  'https://ticketator.web.app',
  'https://ticketator.firebaseapp.com',
  ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : [])
];

const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
  ? process.env.CORS_ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
  : defaultAllowedOrigins;

// Middlewares globales
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    // Permitir peticiones sin Origin (CLI, MCP server, curl, healthchecks)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE']
}));
app.use(express.json());

// Healthcheck (requerido para Google Cloud Run)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Rutas de la API v1
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/tickets', ticketRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/upload', uploadRoutes);

// Manejador 404
app.use((req, res) => {
  res.status(404).json({
    error: 'NotFound',
    message: `Ruta ${req.method} ${req.url} no encontrada.`
  });
});

app.use(globalErrorHandler);

// Arrancar servidor
app.listen(port, () => {
  console.log(`🚀 [Ticketator API] Servidor activo en http://localhost:${port}`);
  console.log(`📌 Health check en http://localhost:${port}/health`);
});

export default app;
