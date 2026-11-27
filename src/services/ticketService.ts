import { 
  collection, 
  doc, 
  setDoc, 
  onSnapshot, 
  updateDoc, 
  deleteDoc,
  addDoc,
  getDoc,
  getDocs,
  query, 
  orderBy,
  where,
  runTransaction,
  writeBatch,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';


import { 
  ref, 
  uploadBytes,
  uploadBytesResumable, 
  getDownloadURL 
} from 'firebase/storage';
import { db, storage, auth } from '../config/firebase';
import { Ticket, TicketComment, TicketStatus, ClarificationRequest, TicketAttachment, TicketChecklistItem, InReviewSegment } from '../types/ticket';
import { getTicketWaitingFor, getWaitingForAfterComment, getWaitingForAfterStatusChange } from '../utils/ticketFlow';
import { uniqueCompanyNames } from '../utils/companyUtils';

export const MAX_ATTACHMENT_SIZE_MB = 100;
export const MAX_ATTACHMENT_SIZE_BYTES = MAX_ATTACHMENT_SIZE_MB * 1024 * 1024;
import { reconstructInReviewSegmentsFromComments, sumClosedSegmentsMs } from '../utils/inReviewTimeUtils';

const LOCAL_STORAGE_KEY = 'ticketator_local_tickets';
const LOCAL_COMMENTS_KEY = 'ticketator_local_comments';

function computeNextInReviewFields(
  currentTicket: Pick<Ticket, 'status' | 'inReviewSegments' | 'inReviewPaused'>,
  newStatus: TicketStatus,
  nowIso: string
): {
  inReviewSegments: InReviewSegment[];
  inReviewPaused: boolean;
  inReviewPausedAt: string | null;
  inReviewTotalMs: number;
} {
  const existing: InReviewSegment[] = (currentTicket.inReviewSegments || []).map((s) => ({ ...s }));
  const wasInReview = currentTicket.status === 'en_revision';
  const willBeInReview = newStatus === 'en_revision';

  if (!wasInReview && willBeInReview) {
    // Asegurar que no haya tramos abiertos previos
    const closed = existing.map((s) => (s.endedAt ? s : { ...s, endedAt: nowIso }));
    closed.push({ startedAt: nowIso, source: 'live' });
    return {
      inReviewSegments: closed,
      inReviewPaused: false,
      inReviewPausedAt: null,
      inReviewTotalMs: sumClosedSegmentsMs(closed)
    };
  }

  if (wasInReview && !willBeInReview) {
    const closed = existing.map((s) => (s.endedAt ? s : { ...s, endedAt: nowIso }));
    return {
      inReviewSegments: closed,
      inReviewPaused: false,
      inReviewPausedAt: null,
      inReviewTotalMs: sumClosedSegmentsMs(closed)
    };
  }

  return {
    inReviewSegments: existing,
    inReviewPaused: Boolean(currentTicket.inReviewPaused),
    inReviewPausedAt: null,
    inReviewTotalMs: sumClosedSegmentsMs(existing)
  };
}

let isFirebaseOnline = false;

export const checkFirebaseConnection = async (): Promise<boolean> => {
  try {
    if (import.meta.env.VITE_FIREBASE_API_KEY) {
      isFirebaseOnline = true;
      return true;
    }
  } catch (e) {
    console.warn('Usando almacenamiento local de respaldo');
  }
  isFirebaseOnline = false;
  return false;
};

export const ticketService = {
  // 0. Generar ID consecutivo garantizado (TCK-0001, TCK-0002, etc.)
  async getNextTicketId(): Promise<string> {
    if (isFirebaseOnline) {
      try {
        const counterRef = doc(db, 'system', 'ticket_counter');
        const nextNumber = await runTransaction(db, async (transaction) => {
          const counterDoc = await transaction.get(counterRef);
          let current = 0;
          if (counterDoc.exists()) {
            current = counterDoc.data().current || 0;
          }
          const next = current + 1;
          transaction.set(counterRef, { current: next, updatedAt: new Date().toISOString() }, { merge: true });
          return next;
        });

        return `TCK-${String(nextNumber).padStart(4, '0')}`;
      } catch (err) {
        console.warn('Error en runTransaction contador Firestore, recurriendo a local:', err);
      }
    }

    // Fallback local consecutivo
    const localCounter = parseInt(localStorage.getItem('ticketator_local_counter') || '0', 10) + 1;
    localStorage.setItem('ticketator_local_counter', localCounter.toString());
    return `TCK-${String(localCounter).padStart(4, '0')}`;
  },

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

      const cleanupTimers = (inactivityTimerRef: { current?: ReturnType<typeof setTimeout> }, maxTimer: ReturnType<typeof setTimeout>) => {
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

    const headers: Record<string, string> = {};
    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      } catch (authErr) {
        console.warn('No se pudo obtener token de autenticación para upload backend:', authErr);
      }
    }

    const apiEndpoints = [
      'https://ticketator-api-zlkwvwa5la-uc.a.run.app/api/v1/upload',
      'https://us-central1-artbpo.cloudfunctions.net/ticketator_uploadFile'
    ];

    let lastError = null;
    for (const endpoint of apiEndpoints) {
      try {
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
        } else {
          lastError = new Error(`Backend upload failed (${res.status} ${res.statusText}) en ${endpoint}`);
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('Fallo la subida a través del backend');
  },

  // 1. Subir vídeo: Primero frontend directo, si falla o se congela -> Fallback Backend
  async uploadVideo(ticketId: string, videoBlob: Blob): Promise<{ videoUrl: string; storagePath: string }> {
    const storagePath = `tickets/${ticketId}/evidence_${Date.now()}.webm`;
    const contentType = videoBlob.type || 'video/webm';

    // 1. Intento directo frontend
    if (isFirebaseOnline) {
      try {
        const videoUrl = await this._uploadDirectToStorage(storagePath, videoBlob, contentType, 7000);
        return { videoUrl, storagePath };
      } catch (directErr) {
        console.warn('Subida directa de vídeo falló o excedió timeout (posible firewall). Conmutando a Backend Proxy...', directErr);
      }
    }

    // 2. Fallback a Backend Proxy (evita bloqueos de red corporativa)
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
  async uploadAttachment(ticketId: string, file: File | Blob, customName?: string): Promise<{ url: string; storagePath: string; type: string; size: number; name: string }> {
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

    // 1. Intento directo frontend
    if (isFirebaseOnline) {
      try {
        const url = await this._uploadDirectToStorage(storagePath, file, fileType, 10000);
        return { url, storagePath, type: fileType, size: fileSize, name: fileName };
      } catch (directErr) {
        console.warn(`Subida directa de adjunto ${fileName} falló/timeout. Conmutando a Backend Proxy...`, directErr);
      }
    }

    // 2. Fallback a Backend Proxy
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

      // Si es una imagen pequeña (<2MB), guardamos en base64 permanente
      if (fileType.startsWith('image/') && fileSize < 2 * 1024 * 1024) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          return {
            url: dataUrl,
            storagePath: `data://tickets/${ticketId}/attachments/${fileName}`,
            type: fileType,
            size: fileSize,
            name: fileName
          };
        } catch (_) {}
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

    if (isFirebaseOnline) {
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

  // 4. Crear Ticket
  async createTicket(ticket: Ticket): Promise<void> {
    const now = new Date().toISOString();
    const enrichedTicket: Ticket = {
      ...ticket,
      waitingFor: ticket.waitingFor || (ticket.lastActorRole === 'dev' ? 'user' : 'dev'),
      lastActorRole: ticket.lastActorRole || 'user',
      lastActorName: ticket.lastActorName || ticket.authorName,
      lastActorEmail: ticket.lastActorEmail || ticket.authorEmail,
      lastActivityAt: ticket.lastActivityAt || ticket.createdAt || now,
      lastActivityType: ticket.lastActivityType || 'created',
      lastUpdatedByEmail: ticket.lastUpdatedByEmail || ticket.authorEmail,
    };

    // Sanitizar objeto: Firestore rechaza campos con valor 'undefined'
    const sanitizedTicket = JSON.parse(JSON.stringify(enrichedTicket));

    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticket.id);
        await setDoc(docRef, sanitizedTicket);

        // El procesamiento con Gemini y envío de emails es manejado automáticamente
        // por el trigger nativo de Firestore en Cloud Functions (ticketator_onTicketCreated).
        return;
      } catch (e) {
        console.error('Error en Firestore createTicket:', e);
        throw e;
      }
    }

    // Local Fallback
    const existing = this.getLocalTickets();
    const updated = [sanitizedTicket, ...existing];
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  // Invocar Cloud Function vía HTTP en la nube
  async triggerGeminiHttpProcessing(ticketId: string, ticketData: any) {
    const endpoint = 'https://us-central1-artbpo.cloudfunctions.net/ticketator_processTicketHttp';

    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId, ticketData })
      });
      console.log('✅ Invocación a Gemini Cloud Function completada');
    } catch (err) {
      console.log('ℹ️ La Cloud Function se ejecutará mediante el trigger nativo de Firestore');
    }
  },

  // 5. Suscribirse a Tickets en Tiempo Real
  subscribeTickets(callback: (tickets: Ticket[]) => void): () => void {
    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
        return onSnapshot(q, (snapshot) => {
          const tickets: Ticket[] = [];
          snapshot.forEach((doc) => {
            const data = doc.data() as Ticket; tickets.push({ ...data, id: data.id || doc.id });
          });
          callback(tickets);
        });
      } catch (e) {
        console.warn('Error en suscripción Firestore:', e);
      }
    }

    const notifyLocal = () => {
      callback(this.getLocalTickets());
    };

    window.addEventListener('ticketator_storage_updated', notifyLocal);
    window.addEventListener('storage', notifyLocal);
    notifyLocal();

    return () => {
      window.removeEventListener('ticketator_storage_updated', notifyLocal);
      window.removeEventListener('storage', notifyLocal);
    };
  },

  // 6. Archivar Ticket (Soft Delete - el usuario o dev archiva el ticket, no se borra físicamente)
  async archiveTicket(ticketId: string, actor?: { name?: string; email?: string }): Promise<void> {
    const archivedAt = new Date().toISOString();
    const archivedBy = actor?.name || 'Usuario';
    const archivedByEmail = actor?.email || '';

    // Local
    const tickets = this.getLocalTickets().map((t) => {
      if (t.id === ticketId) {
        return { ...t, archived: true, archivedAt, archivedBy, archivedByEmail, updatedAt: archivedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));

    // Firestore
    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticketId);
        await updateDoc(docRef, {
          archived: true,
          archivedAt,
          archivedBy,
          archivedByEmail,
          updatedAt: archivedAt
        });
        console.log(`📦 Ticket #${ticketId} archivado`);
      } catch (e) {
        console.error('Error archivando ticket en Firestore:', e);
        throw e;
      }
    }
  },

  // 6b. Desarchivar / Restaurar Ticket
  async restoreTicket(ticketId: string): Promise<void> {
    const updatedAt = new Date().toISOString();

    // Local
    const tickets = this.getLocalTickets().map((t) => {
      if (t.id === ticketId) {
        return { ...t, archived: false, archivedAt: undefined, archivedBy: undefined, archivedByEmail: undefined, updatedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));

    // Firestore
    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticketId);
        await updateDoc(docRef, {
          archived: false,
          archivedAt: null,
          archivedBy: null,
          archivedByEmail: null,
          updatedAt
        });
        console.log(`♻️ Ticket #${ticketId} restaurado`);
      } catch (e) {
        console.error('Error restaurando ticket en Firestore:', e);
        throw e;
      }
    }
  },

  // 6c. Eliminar Ticket Definitivamente (Hard Delete - exclusivo de brain@npr.cl)
  async permanentlyDeleteTicket(ticketId: string): Promise<void> {
    // 1. Borrar en almacenamiento local
    const tickets = this.getLocalTickets().filter((t) => t.id !== ticketId);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    localStorage.removeItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`);
    window.dispatchEvent(new Event('ticketator_storage_updated'));

    // 2. Borrar permanentemente en Firestore
    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticketId);
        await deleteDoc(docRef);
        console.log(`🗑️ Ticket #${ticketId} eliminado definitivamente de Firestore`);
      } catch (e) {
        console.error('Error eliminando definitivamente ticket en Firestore:', e);
        throw e;
      }
    }
  },

  // Compatibilidad: deleteTicket redirige a archiveTicket
  async deleteTicket(ticketId: string, actor?: { name?: string; email?: string }): Promise<void> {
    return this.archiveTicket(ticketId, actor);
  },

  // 7. Actualizar Estado de Ticket
  async updateTicketStatus(
    ticketId: string, 
    newStatus: TicketStatus, 
    actor: string | { id: string; name: string; email?: string; role: 'user' | 'dev' },
    options: { suppressEmail?: boolean } = {}
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    const actorId = typeof actor === 'string' ? actor : actor.id;
    const actorName = typeof actor === 'string' ? (actor === 'dev_1' ? 'Tech Lead' : 'Usuario') : actor.name;
    const actorRole = typeof actor === 'string' ? (actor === 'dev_1' ? 'dev' : 'user') : actor.role;
    const actorEmail = typeof actor === 'string' ? undefined : actor.email;

    if (newStatus === 'en_revision' && actorRole !== 'dev') {
      throw new Error('Solo el desarrollador puede cambiar el estado a En Revisión.');
    }

    // Detectar hitos de SLA
    const slaMilestones: { takenAt?: string; firstResolvedAt?: string; finalResolvedAt?: string } = {};
    if (newStatus === 'en_revision' || newStatus === 'requiere_info' || newStatus === 'pendiente_despliegue' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado') {
      slaMilestones.takenAt = updatedAt;
    }
    if (newStatus === 'pendiente_despliegue' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado') {
      slaMilestones.firstResolvedAt = updatedAt;
    }
    if (newStatus === 'resuelto' || newStatus === 'cerrado') {
      slaMilestones.finalResolvedAt = updatedAt;
    }

    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticketId);
        const updatePayload: any = {
          status: newStatus,
          lastActorId: actorId,
          lastActorRole: actorRole,
          lastActorName: actorName,
          lastActorEmail: actorEmail || null,
          lastActivityAt: updatedAt,
          lastActivityType: 'status_change',
          lastUpdatedByEmail: actorEmail || null,
          suppressEmail: options.suppressEmail === true,
          updatedAt
        };
        if (actorId === 'system_auto_close' || (newStatus === 'cerrado' && actorName.includes('Auto-cierre'))) {
          updatePayload.suppressEmail = true;
        }

        // En Firestore, sólo setear si aún no existen para no sobreescribir la fecha original
        const docSnap = await getDoc(docRef);
        let statusChangeComment: TicketComment | undefined;
        if (docSnap.exists()) {
          const currentData = docSnap.data() as Ticket;
          updatePayload.waitingFor = getWaitingForAfterStatusChange(currentData, newStatus);
          statusChangeComment = {
            id: `cmt_${Date.now()}`,
            ticketId,
            authorId: actorId,
            authorName: actorName,
            authorEmail: actorEmail,
            authorRole: actorRole,
            content: `Cambió el estado del ticket a **${newStatus.toUpperCase()}**`,
            statusChange: { from: currentData.status, to: newStatus },
            suppressEmail: true,
            createdAt: updatedAt
          };
          updatePayload.commentCount = (currentData.commentCount || 0) + 1;
          updatePayload.statusChangeCommentId = statusChangeComment.id;
          if (!currentData.takenAt && slaMilestones.takenAt) {
            updatePayload.takenAt = slaMilestones.takenAt;
          }
          if (!currentData.firstResolvedAt && slaMilestones.firstResolvedAt) {
            updatePayload.firstResolvedAt = slaMilestones.firstResolvedAt;
          }
          if (newStatus === 'resuelto' || (newStatus === 'cerrado' && currentData.status !== 'resuelto')) {
            updatePayload.finalResolvedAt = slaMilestones.finalResolvedAt;
          } else if (newStatus === 'cerrado' && !currentData.finalResolvedAt) {
            updatePayload.finalResolvedAt = currentData.lastActivityAt || currentData.updatedAt || updatedAt;
          }

          let accumulatedClientWait = currentData.clientWaitTimeMs || 0;
          if (getTicketWaitingFor(currentData) === 'user') {
            const entered = new Date(
              currentData.clientEnteredAt || currentData.lastActivityAt || currentData.createdAt
            ).getTime();
            const nowTime = new Date(updatedAt).getTime();
            if (Number.isFinite(entered) && nowTime > entered) {
              accumulatedClientWait += (nowTime - entered);
            }
          }
          updatePayload.clientWaitTimeMs = accumulatedClientWait;
          updatePayload.clientEnteredAt = updatePayload.waitingFor === 'user' ? updatedAt : null;

          if (currentData.status !== newStatus) {
            const nextInReview = computeNextInReviewFields(currentData, newStatus, updatedAt);
            updatePayload.inReviewSegments = nextInReview.inReviewSegments;
            updatePayload.inReviewPaused = nextInReview.inReviewPaused;
            updatePayload.inReviewPausedAt = nextInReview.inReviewPausedAt;
            updatePayload.inReviewTotalMs = nextInReview.inReviewTotalMs;
          }
        }

        const batch = writeBatch(db);
        batch.update(docRef, updatePayload);
        if (statusChangeComment) {
          const commentRef = doc(db, 'tickets', ticketId, 'comments', statusChangeComment.id);
          batch.set(commentRef, JSON.parse(JSON.stringify(statusChangeComment)));
        }
        await batch.commit();
        return;
      } catch (e) {
        console.warn('Error Firestore updateStatus:', e);
      }
    }

    const tickets = this.getLocalTickets();
    const idx = tickets.findIndex(t => t.id === ticketId);
    if (idx !== -1) {
      const oldStatus = tickets[idx].status;
      const oldLastActivityAt = tickets[idx].lastActivityAt;
      const previousWaitingFor = getTicketWaitingFor(tickets[idx]);
      tickets[idx].waitingFor = getWaitingForAfterStatusChange(tickets[idx], newStatus);

      let accumulatedClientWait = tickets[idx].clientWaitTimeMs || 0;
      if (previousWaitingFor === 'user') {
        const entered = new Date(
          tickets[idx].clientEnteredAt || tickets[idx].lastActivityAt || tickets[idx].createdAt
        ).getTime();
        const nowTime = new Date(updatedAt).getTime();
        if (Number.isFinite(entered) && nowTime > entered) {
          accumulatedClientWait += (nowTime - entered);
        }
      }
      tickets[idx].clientWaitTimeMs = accumulatedClientWait;

      tickets[idx].clientEnteredAt = tickets[idx].waitingFor === 'user' ? updatedAt : undefined;

      if (oldStatus !== newStatus) {
        const nextInReview = computeNextInReviewFields(tickets[idx], newStatus, updatedAt);
        tickets[idx].inReviewSegments = nextInReview.inReviewSegments;
        tickets[idx].inReviewPaused = nextInReview.inReviewPaused;
        tickets[idx].inReviewPausedAt = undefined;
        tickets[idx].inReviewTotalMs = nextInReview.inReviewTotalMs;
      }

      tickets[idx].status = newStatus;
      tickets[idx].lastActorRole = actorRole;
      tickets[idx].lastActorName = actorName;
      tickets[idx].lastActorEmail = actorEmail;
      tickets[idx].lastActivityAt = updatedAt;
      tickets[idx].lastActivityType = 'status_change';
      tickets[idx].lastUpdatedByEmail = actorEmail;
      tickets[idx].suppressEmail = options.suppressEmail === true ||
        actorId === 'system_auto_close' ||
        (newStatus === 'cerrado' && actorName.includes('Auto-cierre'));
      tickets[idx].updatedAt = updatedAt;

      if (!tickets[idx].takenAt && slaMilestones.takenAt) {
        tickets[idx].takenAt = slaMilestones.takenAt;
      }
      if (!tickets[idx].firstResolvedAt && slaMilestones.firstResolvedAt) {
        tickets[idx].firstResolvedAt = slaMilestones.firstResolvedAt;
      }
      if (newStatus === 'resuelto' || (newStatus === 'cerrado' && oldStatus !== 'resuelto')) {
        tickets[idx].finalResolvedAt = slaMilestones.finalResolvedAt;
      } else if (newStatus === 'cerrado' && !tickets[idx].finalResolvedAt) {
        tickets[idx].finalResolvedAt = oldLastActivityAt || tickets[idx].updatedAt || updatedAt;
      }

      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));

      await this.addComment({
        id: `cmt_${Date.now()}`,
        ticketId,
        authorId: actorId,
        authorName: actorName,
        authorEmail: actorEmail,
        authorRole: actorRole,
        content: `Cambió el estado del ticket a **${newStatus.toUpperCase()}**`,
        statusChange: { from: oldStatus, to: newStatus },
        suppressEmail: true,
        createdAt: updatedAt
      });

      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }
  },

  // 7.1 Despliegue Masivo: Pasa múltiples tickets a 'validar_usuario' y registra el batch para enviar 1 solo correo consolidado por usuario
  async batchDeployTickets(
    ticketsToDeploy: Ticket[],
    releaseNotes: string,
    actor: { id: string; name: string; email?: string; role: 'user' | 'dev' },
    deployVersion?: string
  ): Promise<string> {
    const updatedAt = new Date().toISOString();
    const batchId = `deploy_${Date.now()}`;
    const actorEmail = actor.email || undefined;
    const actorName = actor.name || 'Tech Lead';
    const versionClean = deployVersion?.trim() || undefined;

    if (isFirebaseOnline) {
      try {
        const batch = writeBatch(db);

        // 1. Guardar el documento del lote en deploy_batches
        const batchDocRef = doc(db, 'deploy_batches', batchId);
        const batchPayload = {
          id: batchId,
          releaseNotes: releaseNotes.trim(),
          deployVersion: versionClean || null,
          actorId: actor.id,
          actorName: actorName,
          actorEmail: actorEmail || null,
          createdAt: updatedAt,
          tickets: ticketsToDeploy.map(t => ({
            id: t.id,
            title: t.title,
            category: t.category,
            priority: t.priority,
            authorName: t.authorName || 'Usuario',
            authorEmail: t.authorEmail || '',
            companyName: t.companyName || ''
          }))
        };
        batch.set(batchDocRef, batchPayload);

        // 2. Actualizar cada ticket en el batch
        for (const ticket of ticketsToDeploy) {
          const ticketRef = doc(db, 'tickets', ticket.id);

          let accumulatedClientWait = ticket.clientWaitTimeMs || 0;
          if (getTicketWaitingFor(ticket) === 'user') {
            const entered = new Date(
              ticket.clientEnteredAt || ticket.lastActivityAt || ticket.createdAt
            ).getTime();
            const nowTime = new Date(updatedAt).getTime();
            if (Number.isFinite(entered) && nowTime > entered) {
              accumulatedClientWait += (nowTime - entered);
            }
          }

          const updatePayload: any = {
            status: 'validar_usuario',
            waitingFor: 'user',
            batchDeployId: batchId,
            ...(versionClean ? { deployVersion: versionClean } : {}),
            suppressIndividualEmail: true,
            lastActorRole: actor.role,
            lastActorName: actorName,
            lastActorEmail: actorEmail || null,
            lastActivityAt: updatedAt,
            lastActivityType: 'status_change',
            lastUpdatedByEmail: actorEmail || null,
            updatedAt,
            clientWaitTimeMs: accumulatedClientWait,
            clientEnteredAt: updatedAt
          };

          if (!ticket.takenAt) {
            updatePayload.takenAt = updatedAt;
          }
          if (!ticket.firstResolvedAt) {
            updatePayload.firstResolvedAt = updatedAt;
          }
          if (ticket.status === 'en_revision') {
            const nextInReview = computeNextInReviewFields(ticket, 'validar_usuario', updatedAt);
            updatePayload.inReviewSegments = nextInReview.inReviewSegments;
            updatePayload.inReviewPaused = false;
            updatePayload.inReviewPausedAt = null;
            updatePayload.inReviewTotalMs = nextInReview.inReviewTotalMs;
          }

          batch.update(ticketRef, updatePayload);

          // Formatear versión a una sola línea limpia (ej: "Front: v1.0.17 • API: v1.0.0")
          const singleLineVersion = versionClean
            ? versionClean.split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(' • ')
            : '';

          // Construcción del comentario
          let commentBody = `🚀 **Solución Desplegada a Producción**\n\nEl requerimiento fue implementado y se encuentra listo para validación.`;
          if (singleLineVersion) {
            commentBody += `\n\n📌 **Versión Desplegada:** \`${singleLineVersion}\``;
          }
          if (releaseNotes.trim()) {
            commentBody += `\n\n📝 **Notas del Despliegue:**\n${releaseNotes.trim()}`;
          }

          // Agregar comentario en la subcolección
          const commentId = `cmt_deploy_${Date.now()}_${ticket.id}`;
          const commentRef = doc(db, 'tickets', ticket.id, 'comments', commentId);
          const commentPayload: any = {
            id: commentId,
            ticketId: ticket.id,
            authorId: actor.id,
            authorName: actorName,
            authorEmail: actorEmail,
            authorRole: actor.role,
            content: commentBody,
            statusChange: { from: ticket.status, to: 'validar_usuario' },
            suppressEmail: true,
            batchDeployId: batchId,
            ...(versionClean ? { deployVersion: versionClean } : {}),
            createdAt: updatedAt
          };
          batch.set(commentRef, JSON.parse(JSON.stringify(commentPayload)));
        }

        await batch.commit();
        console.log(`✅ [batchDeployTickets] Batch #${batchId} committed successfully for ${ticketsToDeploy.length} tickets.`);
        return batchId;
      } catch (e) {
        console.error('Error Firestore batchDeployTickets:', e);
        throw e;
      }
    }

    // Fallback local
    const tickets = this.getLocalTickets();
    for (const ticketToDeploy of ticketsToDeploy) {
      const idx = tickets.findIndex(t => t.id === ticketToDeploy.id);
      if (idx !== -1) {
        let accumulatedClientWait = tickets[idx].clientWaitTimeMs || 0;
        if (getTicketWaitingFor(tickets[idx]) === 'user') {
          const entered = new Date(
            tickets[idx].clientEnteredAt || tickets[idx].lastActivityAt || tickets[idx].createdAt
          ).getTime();
          const nowTime = new Date(updatedAt).getTime();
          if (Number.isFinite(entered) && nowTime > entered) {
            accumulatedClientWait += nowTime - entered;
          }
        }
        tickets[idx].clientWaitTimeMs = accumulatedClientWait;
        tickets[idx].status = 'validar_usuario';
        tickets[idx].waitingFor = 'user';
        tickets[idx].batchDeployId = batchId;
        if (versionClean) {
          tickets[idx].deployVersion = versionClean;
        }
        tickets[idx].updatedAt = updatedAt;
        tickets[idx].lastActivityAt = updatedAt;
        tickets[idx].lastActivityType = 'status_change';
        tickets[idx].clientEnteredAt = updatedAt;
        tickets[idx].lastActorRole = actor.role;
        tickets[idx].lastActorName = actorName;
        tickets[idx].lastActorEmail = actorEmail;
        tickets[idx].commentCount = (tickets[idx].commentCount || 0) + 1;
        if (!tickets[idx].firstResolvedAt) {
          tickets[idx].firstResolvedAt = updatedAt;
        }

        const deployComment: TicketComment = {
          id: `cmt_deploy_${Date.now()}_${ticketToDeploy.id}`,
          ticketId: ticketToDeploy.id,
          authorId: actor.id,
          authorName: actorName,
          authorEmail: actorEmail,
          authorRole: actor.role,
          content: '🚀 **Solución Desplegada a Producción**\n\nEl requerimiento fue implementado y se encuentra listo para validación.',
          statusChange: { from: ticketToDeploy.status, to: 'validar_usuario' },
          createdAt: updatedAt
        };
        const comments = this.getLocalComments(ticketToDeploy.id);
        comments.push(deployComment);
        localStorage.setItem(`${LOCAL_COMMENTS_KEY}_${ticketToDeploy.id}`, JSON.stringify(comments));
      }
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    for (const ticket of ticketsToDeploy) {
      window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId: ticket.id } }));
    }
    window.dispatchEvent(new Event('ticketator_storage_updated'));
    return batchId;
  },

  // 8. Comentarios (con soporte opcional de cambio de estado atómico)
  async addComment(comment: TicketComment, newStatus?: TicketStatus): Promise<void> {
    if (newStatus === 'en_revision' && comment.authorRole !== 'dev') {
      throw new Error('Solo el desarrollador puede cambiar el estado a En Revisión.');
    }

    const sanitizedComment = JSON.parse(JSON.stringify(comment));
    const now = comment.createdAt || new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const commentDocRef = doc(db, 'tickets', comment.ticketId, 'comments', comment.id);
        await setDoc(commentDocRef, sanitizedComment);

        // Actualizar datos del ticket principal
        const ticketRef = doc(db, 'tickets', comment.ticketId);
        const updateData: any = {
          waitingFor: getWaitingForAfterComment(comment.authorRole, newStatus),
          lastActorRole: comment.authorRole,
          lastActorName: comment.authorName,
          lastActorEmail: comment.authorEmail || null,
          lastActivityAt: now,
          lastActivityType: newStatus ? 'status_change' : 'comment',
          lastUpdatedByEmail: comment.authorEmail || null,
          updatedAt: now
        };

        const docSnap = await getDoc(ticketRef);
        const currentData = docSnap.exists() ? docSnap.data() as Ticket : undefined;
        if (currentData) {
          let accumulatedClientWait = currentData.clientWaitTimeMs || 0;
          if (getTicketWaitingFor(currentData) === 'user') {
            const entered = new Date(
              currentData.clientEnteredAt || currentData.lastActivityAt || currentData.createdAt
            ).getTime();
            const nowTime = new Date(now).getTime();
            if (Number.isFinite(entered) && nowTime > entered) {
              accumulatedClientWait += nowTime - entered;
            }
          }
          updateData.clientWaitTimeMs = accumulatedClientWait;
          updateData.clientEnteredAt = updateData.waitingFor === 'user' ? now : null;
          if (comment.authorRole === 'dev' && !currentData.takenAt) {
            updateData.takenAt = now;
          }
        }

        if (comment.clarificationRequest) {
          updateData.activeClarification = comment.clarificationRequest;
        }

        if (newStatus) {
          updateData.status = newStatus;
          updateData.statusChangeCommentId = comment.id;
          if (
            comment.authorRole === 'dev' &&
            !currentData?.firstResolvedAt &&
            (newStatus === 'pendiente_despliegue' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado')
          ) {
            updateData.firstResolvedAt = now;
          }
          if (newStatus === 'resuelto' || (newStatus === 'cerrado' && currentData?.status !== 'resuelto')) {
            updateData.finalResolvedAt = now;
          } else if (newStatus === 'cerrado' && !currentData?.finalResolvedAt) {
            updateData.finalResolvedAt = currentData?.lastActivityAt || currentData?.updatedAt || now;
          }
        }

        await updateDoc(ticketRef, updateData);
        return;
      } catch (e) {
        console.warn('Error Firestore addComment:', e);
      }
    }

    const comments = this.getLocalComments(comment.ticketId);
    comments.push(sanitizedComment);
    localStorage.setItem(`${LOCAL_COMMENTS_KEY}_${comment.ticketId}`, JSON.stringify(comments));

    const tickets = this.getLocalTickets();
    const tIdx = tickets.findIndex(t => t.id === comment.ticketId);
    if (tIdx !== -1) {
      const previousStatus = tickets[tIdx].status;
      const previousWaitingFor = getTicketWaitingFor(tickets[tIdx]);
      let accumulatedClientWait = tickets[tIdx].clientWaitTimeMs || 0;
      if (previousWaitingFor === 'user') {
        const entered = new Date(
          tickets[tIdx].clientEnteredAt || tickets[tIdx].lastActivityAt || tickets[tIdx].createdAt
        ).getTime();
        const nowTime = new Date(now).getTime();
        if (Number.isFinite(entered) && nowTime > entered) {
          accumulatedClientWait += nowTime - entered;
        }
      }
      tickets[tIdx].clientWaitTimeMs = accumulatedClientWait;
      if (newStatus) {
        tickets[tIdx].status = newStatus;
        tickets[tIdx].statusChangeCommentId = comment.id;
        if (
          comment.authorRole === 'dev' &&
          !tickets[tIdx].firstResolvedAt &&
          (newStatus === 'pendiente_despliegue' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado')
        ) {
          tickets[tIdx].firstResolvedAt = now;
        }
        if (newStatus === 'resuelto' || (newStatus === 'cerrado' && previousStatus !== 'resuelto')) {
          tickets[tIdx].finalResolvedAt = now;
        } else if (newStatus === 'cerrado' && !tickets[tIdx].finalResolvedAt) {
          tickets[tIdx].finalResolvedAt = tickets[tIdx].lastActivityAt || tickets[tIdx].updatedAt || now;
        }
      }
      tickets[tIdx].waitingFor = getWaitingForAfterComment(comment.authorRole, newStatus);
      tickets[tIdx].clientEnteredAt = tickets[tIdx].waitingFor === 'user' ? now : undefined;
      if (comment.clarificationRequest) {
        tickets[tIdx].activeClarification = comment.clarificationRequest;
      }
      if (comment.authorRole === 'dev' && !tickets[tIdx].takenAt) {
        tickets[tIdx].takenAt = now;
      }
      tickets[tIdx].commentCount = (tickets[tIdx].commentCount || 0) + 1;
      tickets[tIdx].lastActorRole = comment.authorRole;
      tickets[tIdx].lastActorName = comment.authorName;
      tickets[tIdx].lastActorEmail = comment.authorEmail;
      tickets[tIdx].lastActivityAt = now;
      tickets[tIdx].lastActivityType = newStatus ? 'status_change' : 'comment';
      tickets[tIdx].lastUpdatedByEmail = comment.authorEmail;
      tickets[tIdx].updatedAt = now;
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }

    window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId: comment.ticketId } }));
  },

  // 8b. Enviar Solicitud de Aclaraciones (Dev -> Usuario)
  async submitClarificationRequest(params: {
    ticket: Ticket;
    devId: string;
    devName: string;
    devEmail?: string;
    understandingMarkdown: string;
    questions: string[];
  }): Promise<void> {
    const { ticket, devId, devName, devEmail, understandingMarkdown, questions } = params;
    const now = new Date().toISOString();

    const clarification: ClarificationRequest = {
      id: `clr_${Date.now()}`,
      ticketId: ticket.id,
      devId,
      devName,
      devEmail,
      understandingMarkdown: understandingMarkdown.trim(),
      questions: questions.map((q, idx) => ({
        id: `q_${Date.now()}_${idx}`,
        question: q.trim()
      })),
      status: 'pending',
      createdAt: now
    };

    // Construir contenido Markdown legible para el hilo de comentarios
    let commentMarkdown = `### Análisis del Equipo Técnico y Solicitud de Aclaraciones\n\n`;
    commentMarkdown += `${understandingMarkdown.trim()}\n\n`;
    commentMarkdown += `---\n\n#### Preguntas pendientes para el usuario:\n`;
    clarification.questions.forEach((q, idx) => {
      commentMarkdown += `${idx + 1}. ${q.question}\n`;
    });

    const newComment: TicketComment = {
      id: `cmt_${Date.now()}`,
      ticketId: ticket.id,
      authorId: devId,
      authorName: devName,
      authorEmail: devEmail,
      authorRole: 'dev',
      content: commentMarkdown,
      clarificationRequest: clarification,
      statusChange: {
        from: ticket.status,
        to: 'requiere_info'
      },
      createdAt: now
    };

    await this.addComment(newComment, 'requiere_info');
  },

  // 8c. Responder Solicitud de Aclaraciones (Usuario -> Dev)
  async answerClarificationRequest(params: {
    ticket: Ticket;
    user: { id: string; name: string; email?: string };
    answers: Record<string, string>; // questionId -> answer
    generalNote?: string;
  }): Promise<void> {
    const { ticket, user, answers, generalNote } = params;
    const now = new Date().toISOString();

    const activeClarification = ticket.activeClarification;
    if (!activeClarification) {
      throw new Error('No hay una solicitud de aclaraciones pendiente en este ticket.');
    }

    const updatedClarification: ClarificationRequest = {
      ...activeClarification,
      status: 'answered',
      answeredAt: now,
      answeredBy: user.name,
      answeredByEmail: user.email,
      questions: activeClarification.questions.map((q) => ({
        ...q,
        answer: answers[q.id]?.trim() || '',
        answeredAt: now
      }))
    };

    // Construir contenido Markdown con las respuestas
    let responseMarkdown = `### Respuestas y Aclaraciones del Usuario\n\n`;
    if (generalNote && generalNote.trim()) {
      responseMarkdown += `> ${generalNote.trim()}\n\n`;
    }
    responseMarkdown += `#### Respuestas detalladas:\n`;
    updatedClarification.questions.forEach((q, idx) => {
      responseMarkdown += `**${idx + 1}.** ${q.question}\n`;
      responseMarkdown += `↳ *${q.answer || '_(Sin respuesta)_'}*\n\n`;
    });

    const newComment: TicketComment = {
      id: `cmt_${Date.now()}`,
      ticketId: ticket.id,
      authorId: user.id,
      authorName: user.name,
      authorEmail: user.email,
      authorRole: 'user',
      content: responseMarkdown,
      clarificationRequest: updatedClarification,
      statusChange: {
        from: ticket.status,
        to: 'abierto'
      },
      createdAt: now
    };

    // Guardar comentario y cambiar a 'abierto'
    await this.addComment(newComment, 'abierto');

    // Actualizar activeClarification en el ticket directamente
    if (isFirebaseOnline) {
      try {
        const ticketRef = doc(db, 'tickets', ticket.id);
        await updateDoc(ticketRef, {
          activeClarification: updatedClarification,
          status: 'abierto',
          updatedAt: now
        });
      } catch (err) {
        console.warn('Error updating clarification in Firestore:', err);
      }
    } else {
      const tickets = this.getLocalTickets();
      const tIdx = tickets.findIndex(t => t.id === ticket.id);
      if (tIdx !== -1) {
        tickets[tIdx].activeClarification = updatedClarification;
        tickets[tIdx].status = 'abierto';
        tickets[tIdx].updatedAt = now;
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
        window.dispatchEvent(new Event('ticketator_storage_updated'));
      }
    }

    window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId: ticket.id } }));
  },

  // 9. Borrar comentario propio
  async deleteComment(ticketId: string, commentId: string): Promise<void> {
    if (isFirebaseOnline) {
      try {
        // 1. Intentar borrar directamente por ID de documento
        const commentDocRef = doc(db, 'tickets', ticketId, 'comments', commentId);
        const directSnap = await getDoc(commentDocRef);

        if (directSnap.exists()) {
          await deleteDoc(commentDocRef);
        } else {
          // Si fue creado con addDoc legacy y commentId corresponde al campo interno 'id'
          const commentsColl = collection(db, 'tickets', ticketId, 'comments');
          const snap = await getDocs(commentsColl);
          let foundDoc = false;
          for (const docItem of snap.docs) {
            const data = docItem.data();
            if (docItem.id === commentId || data.id === commentId) {
              await deleteDoc(doc(db, 'tickets', ticketId, 'comments', docItem.id));
              foundDoc = true;
              break;
            }
          }
          if (!foundDoc) {
            // Intentar borrar commentDocRef de todos modos
            await deleteDoc(commentDocRef);
          }
        }

        // Actualizar contador en el ticket
        const ticketRef = doc(db, 'tickets', ticketId);
        const docSnap = await getDoc(ticketRef);
        if (docSnap.exists()) {
          const currentCount = docSnap.data().commentCount || 1;
          await updateDoc(ticketRef, {
            commentCount: Math.max(0, currentCount - 1)
          });
        }
        return;
      } catch (e) {
        console.warn('Error Firestore deleteComment:', e);
      }
    }

    // Local storage
    const comments = this.getLocalComments(ticketId);
    const updatedComments = comments.filter(c => c.id !== commentId);
    localStorage.setItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`, JSON.stringify(updatedComments));

    const tickets = this.getLocalTickets();
    const tIdx = tickets.findIndex(t => t.id === ticketId);
    if (tIdx !== -1) {
      tickets[tIdx].commentCount = Math.max(0, (tickets[tIdx].commentCount || 1) - 1);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }

    window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId } }));
  },

  async getComments(ticketId: string): Promise<TicketComment[]> {
    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'tickets', ticketId, 'comments'), orderBy('createdAt', 'asc'));
        const snapshot = await getDocs(q);
        const list: TicketComment[] = [];
        snapshot.forEach(docSnap => {
          list.push({ ...docSnap.data(), id: docSnap.id } as TicketComment);
        });
        return list;
      } catch (e) {
        console.warn('Error obteniendo comentarios de Firestore:', e);
      }
    }
    return this.getLocalComments(ticketId);
  },

  subscribeComments(ticketId: string, callback: (comments: TicketComment[]) => void): () => void {
    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'tickets', ticketId, 'comments'), orderBy('createdAt', 'asc'));
        return onSnapshot(q, (snapshot) => {
          const list: TicketComment[] = [];
          snapshot.forEach(docSnap => {
            const data = docSnap.data();
            list.push({ ...data, id: docSnap.id } as TicketComment);
          });
          callback(list);
        });
      } catch (e) {
        console.warn('Error suscribiendo comentarios Firestore:', e);
      }
    }

    const handler = (e: any) => {
      if (!e.detail || e.detail.ticketId === ticketId) {
        callback(this.getLocalComments(ticketId));
      }
    };

    window.addEventListener('ticketator_comment_added', handler);
    callback(this.getLocalComments(ticketId));

    return () => {
      window.removeEventListener('ticketator_comment_added', handler);
    };
  },

  // 8. Inventario de Empresas / Apps
  async getRecentProjects(authorId: string): Promise<string[]> {
    let tickets: Ticket[];

    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'tickets'), where('authorId', '==', authorId));
        const snapshot = await getDocs(q);
        tickets = snapshot.docs.map((ticketDoc) => ({
          ...ticketDoc.data(),
          id: ticketDoc.id
        } as Ticket));
      } catch (error) {
        console.error('Error obteniendo proyectos recientes del usuario:', error);
        tickets = this.getLocalTickets().filter((ticket) => ticket.authorId === authorId);
      }
    } else {
      tickets = this.getLocalTickets().filter((ticket) => ticket.authorId === authorId);
    }

    const seen = new Set<string>();
    return tickets
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .flatMap((ticket) => {
        const project = ticket.companyName?.trim();
        if (!project || seen.has(project.toLowerCase())) return [];
        seen.add(project.toLowerCase());
        return [project];
      })
      .slice(0, 3);
  },

  async getCompanies(): Promise<string[]> {
    const defaultCompanies = ['ArtBPO', 'Ticketator', 'CRM Comercial', 'Portal Clientes', 'Facturación'];
    const deletedCompanies = new Set<string>();
    try {
      const storedDeleted = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      if (Array.isArray(storedDeleted)) {
        storedDeleted.forEach(d => { if (d) deletedCompanies.add(d.toLowerCase().trim()); });
      }
    } catch {}

    const filterActive = (names: string[]): string[] =>
      names.filter(n => n && !deletedCompanies.has(n.toLowerCase().trim()));

    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'companies'), orderBy('name', 'asc'));
        const snapshot = await getDocs(q);
        const list: string[] = [];
        snapshot.forEach(doc => {
          const data = doc.data();
          if (data.name) list.push(data.name);
        });
        if (list.length > 0) {
          return uniqueCompanyNames(filterActive([...defaultCompanies, ...list]));
        }
      } catch (e) {
        console.warn('Error obteniendo empresas de Firestore:', e);
      }
    }

    const local = localStorage.getItem('ticketator_companies');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        return uniqueCompanyNames(filterActive([...defaultCompanies, ...parsed]));
      } catch {}
    }
    return uniqueCompanyNames(filterActive(defaultCompanies));
  },

  async addCompany(name: string): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) return;

    // Quitar de la lista de eliminadas si se vuelve a crear
    try {
      const storedDeleted: string[] = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      const updatedDeleted = storedDeleted.filter(d => d.toLowerCase().trim() !== cleanName.toLowerCase());
      localStorage.setItem('ticketator_deleted_companies', JSON.stringify(updatedDeleted));
    } catch {}

    if (isFirebaseOnline) {
      try {
        const companyDocId = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await setDoc(doc(db, 'companies', companyDocId), {
          id: companyDocId,
          name: cleanName,
          createdAt: new Date().toISOString()
        }, { merge: true });
      } catch (e) {
        console.warn('Error guardando empresa en Firestore:', e);
      }
    }

    const companies = await this.getCompanies();
    localStorage.setItem('ticketator_companies', JSON.stringify(uniqueCompanyNames([...companies, cleanName])));
  },

  async deleteCompany(name: string, unassignFromTickets: boolean = false): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) return;
    const norm = cleanName.toLowerCase();

    // 1. Guardar en blacklist local
    try {
      const storedDeleted: string[] = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      if (!storedDeleted.some(d => d.toLowerCase().trim() === norm)) {
        storedDeleted.push(cleanName);
        localStorage.setItem('ticketator_deleted_companies', JSON.stringify(storedDeleted));
      }
    } catch {}

    // 2. Limpiar de localStorage ticketator_companies
    try {
      const local = localStorage.getItem('ticketator_companies');
      if (local) {
        const parsed: string[] = JSON.parse(local);
        const filtered = parsed.filter(c => c.toLowerCase().trim() !== norm);
        localStorage.setItem('ticketator_companies', JSON.stringify(filtered));
      }
    } catch {}

    // 3. Eliminar de Firestore colección companies
    if (isFirebaseOnline) {
      try {
        const companyDocId = norm.replace(/[^a-z0-9]/g, '_');
        await deleteDoc(doc(db, 'companies', companyDocId));
      } catch (e) {
        console.warn('Error eliminando empresa de Firestore:', e);
      }
    }

    // 4. Si se solicita desasignar de los tickets existentes
    if (unassignFromTickets) {
      const updatedAt = new Date().toISOString();
      if (isFirebaseOnline) {
        try {
          const ticketsSnap = await getDocs(collection(db, 'tickets'));
          const batch = writeBatch(db);
          let count = 0;
          ticketsSnap.forEach(snap => {
            const data = snap.data();
            if ((data.companyName || '').toLowerCase().trim() === norm) {
              batch.update(snap.ref, { companyName: null, updatedAt });
              count++;
            }
          });
          if (count > 0) {
            await batch.commit();
          }
        } catch (e) {
          console.warn('Error desasignando empresa de tickets en Firestore:', e);
        }
      }

      const tickets = this.getLocalTickets().map(t => {
        if ((t.companyName || '').toLowerCase().trim() === norm) {
          return { ...t, companyName: undefined, updatedAt };
        }
        return t;
      });
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }
  },

  async getSubSections(projectName: string): Promise<string[]> {
    const cleanProject = projectName.trim();
    if (!cleanProject) return [];

    const norm = cleanProject.toLowerCase();
    const subSet = new Set<string>();

    // 1. From Firestore company doc
    if (isFirebaseOnline) {
      try {
        const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const companySnap = await getDoc(doc(db, 'companies', companyDocId));
        if (companySnap.exists()) {
          const data = companySnap.data();
          if (Array.isArray(data?.subSections)) {
            data.subSections.forEach((s: any) => {
              if (typeof s === 'string' && s.trim()) subSet.add(s.trim());
            });
          }
        }
      } catch (e) {
        console.warn('Error obteniendo subsecciones de Firestore company:', e);
      }
    }

    // 2. LocalStorage cache for company subsections
    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      if (Array.isArray(localMap[norm])) {
        localMap[norm].forEach((s: string) => {
          if (s && s.trim()) subSet.add(s.trim());
        });
      }
    } catch {}

    // 3. From tickets history (Firestore o local)
    try {
      let tickets: Ticket[] = [];
      if (isFirebaseOnline) {
        const snap = await getDocs(query(collection(db, 'tickets'), where('companyName', '==', cleanProject)));
        tickets = snap.docs.map(d => ({ ...d.data(), id: d.id } as Ticket));
      } else {
        tickets = this.getLocalTickets();
      }
      tickets.forEach(t => {
        if ((t.companyName || '').trim().toLowerCase() === norm && t.subSection && t.subSection.trim()) {
          subSet.add(t.subSection.trim());
        }
      });
    } catch (e) {
      console.warn('Error leyendo subsecciones desde tickets:', e);
      // Fallback a tickets locales si falla la query
      this.getLocalTickets().forEach(t => {
        if ((t.companyName || '').trim().toLowerCase() === norm && t.subSection && t.subSection.trim()) {
          subSet.add(t.subSection.trim());
        }
      });
    }

    return Array.from(subSet).sort((a, b) => a.localeCompare(b));
  },

  async addSubSection(projectName: string, subSection: string): Promise<void> {
    const cleanProject = projectName.trim();
    const cleanSub = subSection.trim();
    if (!cleanProject || !cleanSub) return;

    const norm = cleanProject.toLowerCase();

    // 1. Update Firestore
    if (isFirebaseOnline) {
      try {
        const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await setDoc(doc(db, 'companies', companyDocId), {
          id: companyDocId,
          name: cleanProject,
          subSections: arrayUnion(cleanSub),
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (e) {
        console.warn('Error guardando subsección en Firestore:', e);
      }
    }

    // 2. Update localStorage
    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      const existing: string[] = Array.isArray(localMap[norm]) ? localMap[norm] : [];
      if (!existing.some(s => s.toLowerCase() === cleanSub.toLowerCase())) {
        localMap[norm] = [...existing, cleanSub];
        localStorage.setItem('ticketator_subsections', JSON.stringify(localMap));
      }
    } catch {}

    window.dispatchEvent(new CustomEvent('ticketator_subsections_updated', {
      detail: { projectName: cleanProject, subSection: cleanSub }
    }));
  },

  async deleteSubSection(projectName: string, subSection: string): Promise<void> {
    const cleanProject = projectName.trim();
    const cleanSub = subSection.trim();
    if (!cleanProject || !cleanSub) return;

    const norm = cleanProject.toLowerCase();

    // 1. Remove from Firestore
    if (isFirebaseOnline) {
      try {
        const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await updateDoc(doc(db, 'companies', companyDocId), {
          subSections: arrayRemove(cleanSub),
          updatedAt: new Date().toISOString()
        });
      } catch (e) {
        console.warn('Error eliminando subsección en Firestore:', e);
      }
    }

    // 2. Remove from localStorage
    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      if (Array.isArray(localMap[norm])) {
        localMap[norm] = localMap[norm].filter((s: string) => s.toLowerCase() !== cleanSub.toLowerCase());
        localStorage.setItem('ticketator_subsections', JSON.stringify(localMap));
      }
    } catch {}

    window.dispatchEvent(new CustomEvent('ticketator_subsections_updated', {
      detail: { projectName: cleanProject, subSection: cleanSub, deleted: true }
    }));
  },

  async updateTicketSubSection(ticketId: string, subSection?: string): Promise<void> {
    const clean = (subSection || '').trim();
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
          subSection: clean || null,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando subSección en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return { ...t, subSection: clean || undefined, updatedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async updateTicketCompany(ticketId: string, companyName: string): Promise<void> {
    const clean = companyName.trim();
    if (clean) {
      await this.addCompany(clean);
    }

    const updatedAt = new Date().toISOString();
    if (isFirebaseOnline) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
          companyName: clean || null,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando empresa en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return { ...t, companyName: clean || undefined, updatedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async updateAntigravityConversationId(ticketId: string, conversationId: string): Promise<void> {
    const clean = conversationId.trim();
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
          antigravityConversationId: clean || null,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando antigravityConversationId en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return { ...t, antigravityConversationId: clean || undefined, updatedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async updateTicketTitle(ticketId: string, title: string): Promise<void> {
    const clean = title.trim();
    if (!clean) return;
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
          title: clean,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando título en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return { ...t, title: clean, updatedAt };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async updateTicketDescription(ticketId: string, description: string): Promise<void> {
    const clean = description.trim();
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
          description: clean,
          rawInputText: clean,
          transcription: clean,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando descripción en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return { 
          ...t, 
          description: clean, 
          rawInputText: clean, 
          transcription: clean, 
          updatedAt 
        };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async addAttachmentsToTicket(ticketId: string, newAttachments: TicketAttachment[]): Promise<void> {
    if (!newAttachments || newAttachments.length === 0) return;
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const ticketRef = doc(db, 'tickets', ticketId);
        await updateDoc(ticketRef, {
          attachments: arrayUnion(...newAttachments),
          updatedAt
        });
      } catch (e) {
        console.warn('Error añadiendo adjuntos en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        const currentAtts = t.attachments || [];
        return { 
          ...t, 
          attachments: [...currentAtts, ...newAttachments], 
          updatedAt 
        };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async removeAttachmentFromTicket(ticketId: string, attachmentId: string): Promise<void> {
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const ticketRef = doc(db, 'tickets', ticketId);
        const snap = await getDoc(ticketRef);
        if (snap.exists()) {
          const currentAtts: TicketAttachment[] = snap.data().attachments || [];
          const updatedAtts = currentAtts.filter(a => a.id !== attachmentId);
          await updateDoc(ticketRef, {
            attachments: updatedAtts,
            updatedAt
          });
        }
      } catch (e) {
        console.warn('Error eliminando adjunto en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        const currentAtts = t.attachments || [];
        const updatedAtts = currentAtts.filter(a => a.id !== attachmentId);
        return { 
          ...t, 
          attachments: updatedAtts, 
          updatedAt 
        };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  async updateTicketChecklist(ticketId: string, checklist: TicketChecklistItem[]): Promise<void> {
    const updatedAt = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const ticketRef = doc(db, 'tickets', ticketId);
        await updateDoc(ticketRef, {
          checklist,
          updatedAt
        });
      } catch (e) {
        console.warn('Error actualizando checklist en Firestore:', e);
      }
    }

    const tickets = this.getLocalTickets().map(t => {
      if (t.id === ticketId) {
        return {
          ...t,
          checklist,
          updatedAt
        };
      }
      return t;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
  },

  // 12. Auto-cierre de tickets resueltos inactivos (> 3 días)
  // Se ejecuta como máximo 1 vez cada 24 horas (o al iniciar el día)
  async autoCloseResolvedTickets(tickets: Ticket[]): Promise<number> {
    const LAST_CHECK_KEY = 'ticketator_last_autoclose_check';
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

    const lastCheck = localStorage.getItem(LAST_CHECK_KEY);
    const now = Date.now();

    // Si ya se revisó en las últimas 24 horas, no hacer nada para no sobrecargar
    if (lastCheck && now - parseInt(lastCheck, 10) < ONE_DAY_MS) {
      return 0;
    }

    const candidates = tickets.filter(t => {
      if (t.status !== 'resuelto') return false;
      const refDateStr = t.lastActivityAt || t.updatedAt || t.createdAt;
      if (!refDateStr) return false;
      const refTime = new Date(refDateStr).getTime();
      return (now - refTime) >= THREE_DAYS_MS;
    });

    if (candidates.length === 0) {
      localStorage.setItem(LAST_CHECK_KEY, String(now));
      return 0;
    }

    let closedCount = 0;
    for (const ticket of candidates) {
      try {
        await this.updateTicketStatus(ticket.id, 'cerrado', {
          id: 'system_auto_close',
          name: 'Sistema (Auto-cierre)',
          email: 'system@ticketator.internal',
          role: 'dev'
        });
        closedCount++;
      } catch (err) {
        console.warn(`[AutoClose] No se pudo cerrar automáticamente ticket #${ticket.id}:`, err);
      }
    }

    localStorage.setItem(LAST_CHECK_KEY, String(now));
    return closedCount;
  },

  // 13. Enviar recordatorios diarios a clientes con casos esperando respuesta (> 1 día)
  // Se revisa pasivamente cuando un Dev entra a la app (máximo 1 vez cada 24h)
  async checkAndSendClientReminders(): Promise<{ sentCount: number }> {
    const LAST_REMINDER_CHECK_KEY = 'ticketator_last_client_reminders_check';
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();

    const lastCheck = localStorage.getItem(LAST_REMINDER_CHECK_KEY);
    if (lastCheck && now - parseInt(lastCheck, 10) < ONE_DAY_MS) {
      return { sentCount: 0 };
    }

    try {
      const endpoint = 'https://us-central1-artbpo.cloudfunctions.net/ticketator_sendClientRemindersHttp';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem(LAST_REMINDER_CHECK_KEY, String(now));
        return { sentCount: data.emailsSent || 0 };
      }
    } catch (err) {
      console.warn('⚠️ No se pudo disparar recordatorios automáticos de clientes:', err);
    }

    localStorage.setItem(LAST_REMINDER_CHECK_KEY, String(now));
    return { sentCount: 0 };
  },

  // 7.2 Pausa / Reanudación del contador de horas en "en_revision" (sin cambiar estado)
  async toggleInReviewPause(ticketId: string, pause: boolean): Promise<void> {
    const nowIso = new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const docRef = doc(db, 'tickets', ticketId);
        const snap = await getDoc(docRef);
        if (!snap.exists()) return;
        const current = snap.data() as Ticket;
        if (current.status !== 'en_revision') return;

        const existing: InReviewSegment[] = (current.inReviewSegments || []).map((s) => ({ ...s }));

        if (pause) {
          let closedAny = false;
          const updatedSegments = existing.map((s) => {
            if (!s.endedAt) {
              closedAny = true;
              return { ...s, endedAt: nowIso };
            }
            return s;
          });
          if (!closedAny && updatedSegments.length === 0) {
            const fallbackStart = current.takenAt || current.lastActivityAt || current.updatedAt || current.createdAt;
            if (fallbackStart && new Date(fallbackStart).getTime() < new Date(nowIso).getTime()) {
              updatedSegments.push({ startedAt: fallbackStart, endedAt: nowIso, source: 'live' });
            }
          }
          await updateDoc(docRef, {
            inReviewSegments: updatedSegments,
            inReviewPaused: true,
            inReviewPausedAt: nowIso,
            inReviewTotalMs: sumClosedSegmentsMs(updatedSegments)
          });
        } else {
          const closed = existing.map((s) => (s.endedAt ? s : { ...s, endedAt: nowIso }));
          closed.push({ startedAt: nowIso, source: 'live' });
          await updateDoc(docRef, {
            inReviewSegments: closed,
            inReviewPaused: false,
            inReviewPausedAt: null,
            inReviewTotalMs: sumClosedSegmentsMs(closed)
          });
        }
        return;
      } catch (e) {
        console.warn('Error Firestore toggleInReviewPause:', e);
      }
    }

    const tickets = this.getLocalTickets();
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx !== -1 && tickets[idx].status === 'en_revision') {
      const existing: InReviewSegment[] = (tickets[idx].inReviewSegments || []).map((s) => ({ ...s }));
      if (pause) {
        const updatedSegments = existing.map((s) => (s.endedAt ? s : { ...s, endedAt: nowIso }));
        tickets[idx].inReviewSegments = updatedSegments;
        tickets[idx].inReviewPaused = true;
        tickets[idx].inReviewPausedAt = nowIso;
        tickets[idx].inReviewTotalMs = sumClosedSegmentsMs(updatedSegments);
      } else {
        const closed = existing.map((s) => (s.endedAt ? s : { ...s, endedAt: nowIso }));
        closed.push({ startedAt: nowIso, source: 'live' });
        tickets[idx].inReviewSegments = closed;
        tickets[idx].inReviewPaused = false;
        tickets[idx].inReviewPausedAt = undefined;
        tickets[idx].inReviewTotalMs = sumClosedSegmentsMs(closed);
      }
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }
  },

  // 7.3 Reconstrucción histórica de tramos "en_revision" (corta períodos > 4h a 4h)
  async backfillHistoricalInReviewSegments(options?: {
    force?: boolean;
    onProgress?: (done: number, total: number) => void;
  }): Promise<{ processed: number; updated: number; cappedCount: number }> {
    const force = Boolean(options?.force);

    if (isFirebaseOnline) {
      const ticketsSnap = await getDocs(collection(db, 'tickets'));
      const docsToProcess = ticketsSnap.docs.filter((d) => {
        if (force) return true;
        const data = d.data() as Ticket;
        return !Array.isArray(data.inReviewSegments);
      });

      const total = docsToProcess.length;
      let processed = 0;
      let updated = 0;
      let cappedCount = 0;

      let batch = writeBatch(db);
      let opsInBatch = 0;

      for (const ticketDoc of docsToProcess) {
        const ticket = { id: ticketDoc.id, ...ticketDoc.data() } as Ticket;
        const commentsSnap = await getDocs(
          query(collection(db, 'tickets', ticket.id, 'comments'), orderBy('createdAt', 'asc'))
        );
        const comments = commentsSnap.docs.map((c) => ({ id: c.id, ...c.data() } as TicketComment));
        const res = reconstructInReviewSegmentsFromComments(ticket, comments);
        cappedCount += res.cappedCount;

        batch.update(doc(db, 'tickets', ticket.id), {
          inReviewSegments: res.segments,
          inReviewTotalMs: sumClosedSegmentsMs(res.segments)
        });
        opsInBatch += 1;
        updated += 1;
        processed += 1;

        if (opsInBatch >= 350) {
          await batch.commit();
          batch = writeBatch(db);
          opsInBatch = 0;
        }
        options?.onProgress?.(processed, total);
      }

      if (opsInBatch > 0) {
        await batch.commit();
      }
      return { processed, updated, cappedCount };
    }

    // Modo local
    const tickets = this.getLocalTickets();
    let processed = 0;
    let updated = 0;
    let cappedCount = 0;
    for (let i = 0; i < tickets.length; i++) {
      if (!force && Array.isArray(tickets[i].inReviewSegments)) continue;
      const comments = this.getLocalComments(tickets[i].id);
      const res = reconstructInReviewSegmentsFromComments(tickets[i], comments);
      tickets[i].inReviewSegments = res.segments;
      tickets[i].inReviewTotalMs = sumClosedSegmentsMs(res.segments);
      cappedCount += res.cappedCount;
      updated += 1;
      processed += 1;
      options?.onProgress?.(processed, tickets.length);
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
    window.dispatchEvent(new Event('ticketator_storage_updated'));
    return { processed, updated, cappedCount };
  },

  getLocalTickets(): Ticket[] {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  getLocalComments(ticketId: string): TicketComment[] {
    const raw = localStorage.getItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
};


