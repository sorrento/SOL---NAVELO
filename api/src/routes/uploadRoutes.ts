import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.js';
import { getTicketById } from '../services/ticketService.js';
import { uploadFileToStorage } from '../services/uploadService.js';
import { HttpError, sendRouteError } from '../utils/errors.js';
import { fetchSafeRemoteAsset } from '../utils/urlSafety.js';

const router = Router();

// Configurar multer para almacenar en memoria (hasta 100MB por archivo)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024 // 100 MB
  }
});

/**
 * POST /api/v1/upload
 * Endpoint de fallback para subida segura de archivos/vídeos cuando el frontend
 * se encuentra en redes corporativas con bloqueo directo a Firebase Storage / Google APIs.
 */
router.post('/', authenticate, upload.single('file'), async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'No se ha proporcionado ningún archivo para subir.'
      });
    }

    const ticketId = typeof req.body.ticketId === 'string' ? req.body.ticketId.trim() : undefined;
    if (ticketId && ticketId !== 'temp') {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(ticketId)) {
        throw new HttpError(400, 'BadRequest', 'ticketId inválido.');
      }
      const ticket = await getTicketById(req.user!, ticketId);
      if (!ticket) {
        throw new HttpError(404, 'NotFound', 'Ticket no encontrado.');
      }
    }

    const result = await uploadFileToStorage({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      ticketId,
      uploadType: req.body.type as string | undefined
    });

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err: unknown) {
    return sendRouteError(res, 'POST /api/v1/upload', err);
  }
});

/**
 * GET /api/v1/upload/image-proxy?url=...
 * Proxy autenticado para descargar imágenes evitando restricciones CORS en cliente.
 */
router.get('/image-proxy', authenticate, async (req: Request, res: Response) => {
  const rawUrl = req.query.url as string | undefined;
  if (!rawUrl) {
    return res.status(400).json({ error: 'BadRequest', message: 'Missing url parameter' });
  }

  try {
    const { buffer, contentType } = await fetchSafeRemoteAsset(rawUrl, {
      maxBytes: 15 * 1024 * 1024,
      timeoutMs: 10000,
      requireImageContentType: true
    });

    res.set('Content-Type', contentType || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(buffer);
  } catch (err: unknown) {
    return sendRouteError(res, 'GET /api/v1/upload/image-proxy', err);
  }
});

export default router;
