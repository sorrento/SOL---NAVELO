import path from 'path';
import { randomUUID } from 'crypto';
import { storage } from '../config/firebase.js';
import { HttpError } from '../utils/errors.js';

export interface UploadFileParams {
  buffer: Buffer;
  originalName?: string;
  mimeType?: string;
  size: number;
  ticketId?: string;
  uploadType?: string;
}

export interface UploadFileResult {
  url: string;
  storagePath: string;
  name: string;
  size: number;
  type: string;
}

const STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || 'navelo1';
const TICKET_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/webm',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'application/pdf',
  'text/plain'
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.mp4',
  '.webm',
  '.mov',
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.pdf',
  '.txt'
]);

function sanitizeFileName(originalName?: string): string {
  const baseName = path.basename(originalName || '').trim();
  const fallbackName = `file_${Date.now()}.bin`;
  const candidate = baseName || fallbackName;
  const sanitized = candidate.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (!sanitized || sanitized === '.' || sanitized === '..' || sanitized.includes('..')) {
    throw new HttpError(400, 'BadRequest', 'Nombre de archivo inválido.');
  }

  return sanitized;
}

function validateFileType(mimeType: string, cleanFileName: string) {
  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
  const ext = path.extname(cleanFileName).toLowerCase();

  if (!ALLOWED_MIME_TYPES.has(normalizedMime) || !ALLOWED_EXTENSIONS.has(ext)) {
    throw new HttpError(400, 'UnsupportedMediaType', 'Tipo de archivo o extensión no permitido.');
  }
}

function buildStoragePath(ticketId: string, uploadType: string, cleanFileName: string): string {
  const timestamp = Date.now();
  if (uploadType === 'video') {
    return `tickets/${ticketId}/evidence_${timestamp}_${cleanFileName}`;
  }
  if (uploadType === 'audio') {
    return `tickets/${ticketId}/voice_${timestamp}_${cleanFileName}`;
  }
  return `tickets/${ticketId}/attachments/${timestamp}_${cleanFileName}`;
}

export async function uploadFileToStorage(params: UploadFileParams): Promise<UploadFileResult> {
  const ticketId = (params.ticketId || 'temp').trim();
  if (!TICKET_ID_REGEX.test(ticketId)) {
    throw new HttpError(400, 'BadRequest', 'ticketId inválido.');
  }

  const uploadType = params.uploadType || 'attachment';
  const cleanFileName = sanitizeFileName(params.originalName);
  const contentType = (params.mimeType || '').trim().toLowerCase();
  validateFileType(contentType, cleanFileName);

  const storagePath = buildStoragePath(ticketId, uploadType, cleanFileName);

  const bucket = storage.bucket(STORAGE_BUCKET);
  const fileRef = bucket.file(storagePath);
  const downloadToken = randomUUID();

  await fileRef.save(params.buffer, {
    contentType,
    resumable: false,
    metadata: {
      contentType,
      metadata: {
        firebaseStorageDownloadTokens: downloadToken
      }
    }
  });

  const encodedPath = encodeURIComponent(storagePath);
  const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${downloadToken}`;

  return {
    url: downloadUrl,
    storagePath,
    name: params.originalName || cleanFileName,
    size: params.size,
    type: contentType
  };
}
