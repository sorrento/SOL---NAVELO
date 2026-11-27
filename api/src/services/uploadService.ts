import { randomUUID } from 'crypto';
import { storage } from '../config/firebase.js';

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

const STORAGE_BUCKET = 'ticketator';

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
  const ticketId = params.ticketId || 'temp';
  const uploadType = params.uploadType || 'attachment';
  const cleanFileName = (params.originalName || `file_${Date.now()}`).replace(/\s+/g, '_');
  const contentType = params.mimeType || 'application/octet-stream';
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
