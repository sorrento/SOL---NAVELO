import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { getApiAuthHeaders, getApiUrl, storage } from '../config/firebase';
import { isFirebaseConnected } from './ticketLocalStore';

export const MAX_ATTACHMENT_SIZE_MB = 100;
export const MAX_ATTACHMENT_SIZE_BYTES = MAX_ATTACHMENT_SIZE_MB * 1024 * 1024;

export const ticketStorageService = {
  /**
   * Helper privado: Intento de subida directa a Firebase Storage con fast-failover por inactividad.
   * Si la red corporativa bloquea o congela la conexión sin progreso durante `inactivityTimeoutMs`,
   * se aborta y pasa al fallback de backend. Mientras haya progreso de bytes, el temporizador se reinicia.
   */
  async _uploadDirectToStorage(
    storagePath: string,
    blobOrFile: Blob | File,
    contentType: string,
    inactivityTimeoutMs: number = 10000
  ): Promise<string> {
    const storageRef = ref(storage, storagePath);
    return new Promise<string>((resolve, reject) => {
      let settled = false;
      let lastBytesTransferred = -1;
      const uploadTask = uploadBytesResumable(storageRef, blobOrFile, { contentType });

      const cleanupTimers = (
        inactivityTimerRef: { current?: ReturnType<typeof setTimeout> },
        maxTimer: ReturnType<typeof setTimeout>
      ) => {
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        clearTimeout(maxTimer);
      };

      const inactivityTimerRef: { current?: ReturnType<typeof setTimeout> } = {};

      const maxTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
          try { uploadTask.cancel(); } catch (_) {}
          reject(new Error('Tiempo máximo total de subida directa excedido (10 min).'));
        }
      }, 10 * 60 * 1000);

      const resetInactivityTimer = () => {
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = setTimeout(() => {
          if (!settled) {
            settled = true;
            clearTimeout(maxTimer);
            try { uploadTask.cancel(); } catch (_) {}
            reject(new Error(`Timeout de inactividad en subida directa a Firebase Storage (${inactivityTimeoutMs}ms)`));
          }
        }, inactivityTimeoutMs);
      };

      resetInactivityTimer();

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.bytesTransferred > lastBytesTransferred) {
            lastBytesTransferred = snapshot.bytesTransferred;
            resetInactivityTimer();
          }
        },
        (err) => {
          if (!settled) {
            settled = true;
            cleanupTimers(inactivityTimerRef, maxTimer);
            reject(err);
          }
        },
        async () => {
          if (!settled) {
            settled = true;
            cleanupTimers(inactivityTimerRef, maxTimer);
            try {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(url);
            } catch (urlErr) {
              reject(urlErr);
            }
          }
        }
      );
    });
  },

  /**
   * Helper privado: Subida a través del Backend propio (Proxy Fallback).
   * Evita bloqueos corporativos a dominios *.web.app y googleapis.com.
   */
  async _uploadViaBackend(
    ticketId: string,
    fileOrBlob: File | Blob,
    fileName: string,
    type: 'video' | 'attachment' | 'audio'
  ): Promise<{ url: string; storagePath: string; name: string; size: number; type: string }> {
    const formData = new FormData();
    formData.append('ticketId', ticketId);
    formData.append('type', type);
    formData.append('file', fileOrBlob, fileName);

    const headers = await getApiAuthHeaders();
    const endpoint = getApiUrl('/api/v1/upload');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: formData
    });

    if (res.ok) {
      const data = await res.json();
      return {
        url: data.url,
        storagePath: data.storagePath,
        name: data.name || fileName,
        size: data.size || fileOrBlob.size,
        type: data.type || fileOrBlob.type || 'application/octet-stream'
      };
    }

    throw new Error(`Backend upload failed (${res.status} ${res.statusText}) en ${endpoint}`);
  },

  // 1. Subir vídeo: Primero frontend directo, si falla o se congela -> Fallback Backend
  async uploadVideo(ticketId: string, videoBlob: Blob): Promise<{ videoUrl: string; storagePath: string }> {
    const storagePath = `tickets/${ticketId}/evidence_${Date.now()}.webm`;
    const contentType = videoBlob.type || 'video/webm';

    if (isFirebaseConnected()) {
      try {
        const videoUrl = await this._uploadDirectToStorage(storagePath, videoBlob, contentType, 7000);
        return { videoUrl, storagePath };
      } catch (directErr) {
        console.warn('Subida directa de vídeo falló o excedió timeout (posible firewall). Conmutando a Backend Proxy...', directErr);
      }
    }

    try {
      const backendRes = await this._uploadViaBackend(ticketId, videoBlob, `evidence_${Date.now()}.webm`, 'video');
      return {
        videoUrl: backendRes.url,
        storagePath: backendRes.storagePath
      };
    } catch (backendErr) {
      console.error('Fallo definitivo de subida de vídeo tanto en cliente como en backend:', backendErr);
      throw new Error('No se pudo subir el archivo de vídeo debido a restricciones de red. Por favor, reintenta o contacta a soporte.');
    }
  },

  // 2. Subir archivo adjunto o captura: Frontend directo -> Backend Proxy -> Error claro
  async uploadAttachment(
    ticketId: string,
    file: File | Blob,
    customName?: string
  ): Promise<{ url: string; storagePath: string; type: string; size: number; name: string }> {
    const fileName = (file as File).name || customName || `attachment_${Date.now()}`;
    const fileType = file.type || 'application/octet-stream';
    const fileSize = file.size;

    if (fileSize > MAX_ATTACHMENT_SIZE_BYTES) {
      const sizeMb = (fileSize / (1024 * 1024)).toFixed(1);
      throw new Error(
        `El archivo "${fileName}" (${sizeMb} MB) supera el límite máximo de ${MAX_ATTACHMENT_SIZE_MB} MB. Súbelo a Google Drive (u otro almacenamiento) y comparte el enlace en el ticket.`
      );
    }

    const cleanFileName = fileName.replace(/\s+/g, '_');
    const storagePath = `tickets/${ticketId}/attachments/${Date.now()}_${cleanFileName}`;

    if (isFirebaseConnected()) {
      try {
        const url = await this._uploadDirectToStorage(storagePath, file, fileType, 10000);
        return { url, storagePath, type: fileType, size: fileSize, name: fileName };
      } catch (directErr) {
        console.warn(`Subida directa de adjunto ${fileName} falló/timeout. Conmutando a Backend Proxy...`, directErr);
      }
    }

    try {
      const backendRes = await this._uploadViaBackend(ticketId, file, fileName, 'attachment');
      return {
        url: backendRes.url,
        storagePath: backendRes.storagePath,
        type: backendRes.type,
        size: backendRes.size,
        name: backendRes.name
      };
    } catch (backendErr) {
      console.warn('Fallback backend falló para adjunto:', backendErr);

      // Límite estricto < 300 KB para no superar el límite de 1 MB de documento en Firestore (incluyendo overhead base64)
      if (fileType.startsWith('image/') && fileSize < 300 * 1024) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          console.warn(
            `[ticketStorageService] Usando fallback data:// para "${fileName}" (${(fileSize / 1024).toFixed(1)} KB) por fallo en Storage/Backend.`
          );
          return {
            url: dataUrl,
            storagePath: `data://tickets/${ticketId}/attachments/${fileName}`,
            type: fileType,
            size: fileSize,
            name: fileName
          };
        } catch (readerErr) {
          console.error(`Error leyendo "${fileName}" con FileReader en fallback:`, readerErr);
        }
      }

      throw new Error(
        `No se pudo subir "${fileName}" (${(fileSize / (1024 * 1024)).toFixed(1)} MB) por restricciones de red o límite del servidor. Como alternativa, súbelo a Google Drive y pega el enlace en el ticket.`
      );
    }
  },

  // 3. Subir pista de audio dictada
  async uploadAudio(ticketId: string, audioBlob: Blob): Promise<{ audioUrl: string; storagePath: string }> {
    const storagePath = `tickets/${ticketId}/voice_${Date.now()}.webm`;
    const contentType = audioBlob.type || 'audio/webm';

    if (isFirebaseConnected()) {
      try {
        const audioUrl = await this._uploadDirectToStorage(storagePath, audioBlob, contentType, 7000);
        return { audioUrl, storagePath };
      } catch (directErr) {
        console.warn('Subida directa de audio falló/timeout. Conmutando a Backend Proxy...', directErr);
      }
    }

    try {
      const backendRes = await this._uploadViaBackend(ticketId, audioBlob, `voice_${Date.now()}.webm`, 'audio');
      return {
        audioUrl: backendRes.url,
        storagePath: backendRes.storagePath
      };
    } catch (backendErr) {
      console.error('Fallo en subida de audio:', backendErr);
      throw new Error('No se pudo guardar la nota de voz debido a restricciones de red.');
    }
  },

  async uploadTicketMedia(ticketId: string, fileOrBlob: Blob | File, fileName: string): Promise<{ url: string; storagePath: string }> {
    const file = fileOrBlob instanceof File
      ? fileOrBlob
      : new File([fileOrBlob], fileName, { type: fileOrBlob.type || 'application/octet-stream' });
    const res = await this.uploadAttachment(ticketId, file);
    return { url: res.url, storagePath: res.storagePath };
  }
};
