import { Router, Request, Response } from 'express';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { storage } from '../config/firebase.js';
import { authenticate } from '../middlewares/auth.js';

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

    const ticketId = (req.body.ticketId as string) || 'temp';
    const uploadType = (req.body.type as string) || 'attachment'; // 'video' | 'attachment' | 'audio'
    const cleanFileName = (file.originalname || `file_${Date.now()}`).replace(/\s+/g, '_');

    let storagePath = '';
    if (uploadType === 'video') {
      storagePath = `tickets/${ticketId}/evidence_${Date.now()}_${cleanFileName}`;
    } else if (uploadType === 'audio') {
      storagePath = `tickets/${ticketId}/voice_${Date.now()}_${cleanFileName}`;
    } else {
      storagePath = `tickets/${ticketId}/attachments/${Date.now()}_${cleanFileName}`;
    }

    // Usar el bucket explícito 'ticketator'
    const bucket = storage.bucket('ticketator');
    const fileRef = bucket.file(storagePath);
    const downloadToken = randomUUID();

    // Guardar el buffer en Firebase Storage con el metadata token estándar
    await fileRef.save(file.buffer, {
      contentType: file.mimetype || 'application/octet-stream',
      resumable: false,
      metadata: {
        contentType: file.mimetype || 'application/octet-stream',
        metadata: {
          firebaseStorageDownloadTokens: downloadToken
        }
      }
    });

    // Formatear la URL estándar idéntica a la que genera getDownloadURL del SDK de Firebase
    const bucketName = bucket.name;
    const encodedPath = encodeURIComponent(storagePath);
    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodedPath}?alt=media&token=${downloadToken}`;

    return res.status(200).json({
      success: true,
      url: downloadUrl,
      storagePath,
      name: file.originalname || cleanFileName,
      size: file.size,
      type: file.mimetype || 'application/octet-stream'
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
