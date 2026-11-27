import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.js';
import { uploadFileToStorage } from '../services/uploadService.js';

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

    const result = await uploadFileToStorage({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      ticketId: req.body.ticketId as string | undefined,
      uploadType: req.body.type as string | undefined
    });

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err: any) {
    console.error('Error en POST /api/v1/upload:', err);
    return res.status(500).json({
      error: 'UploadError',
      message: err.message || 'Error al procesar la subida del archivo en el servidor.'
    });
  }
});

export default router;
