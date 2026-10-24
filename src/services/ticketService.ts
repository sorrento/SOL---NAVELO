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
  runTransaction 
} from 'firebase/firestore';


import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { db, storage } from '../config/firebase';
import { Ticket, TicketComment, TicketStatus } from '../types/ticket';

const LOCAL_STORAGE_KEY = 'ticketator_local_tickets';
const LOCAL_COMMENTS_KEY = 'ticketator_local_comments';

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

  // 1. Subir vídeo a Firebase Storage o local

  async uploadVideo(ticketId: string, videoBlob: Blob): Promise<{ videoUrl: string; storagePath: string }> {
    if (isFirebaseOnline) {
      try {
        const storagePath = `tickets/${ticketId}/evidence_${Date.now()}.webm`;
        const storageRef = ref(storage, storagePath);
        const snapshot = await uploadBytes(storageRef, videoBlob, {
          contentType: videoBlob.type || 'video/webm'
        });
        const videoUrl = await getDownloadURL(snapshot.ref);
        return { videoUrl, storagePath };
      } catch (err) {
        console.warn('Fallo subida a Firebase Storage, recurriendo a local:', err);
      }
    }

    const localUrl = URL.createObjectURL(videoBlob);
    return {
      videoUrl: localUrl,
      storagePath: `local://tickets/${ticketId}/video.webm`
    };
  },

  // 2. Subir archivo adjunto o captura
  async uploadAttachment(ticketId: string, file: File | Blob, customName?: string): Promise<{ url: string; storagePath: string; type: string; size: number; name: string }> {
    const fileName = (file as File).name || customName || `attachment_${Date.now()}`;
    const fileType = file.type || 'application/octet-stream';
    const fileSize = file.size;

    if (isFirebaseOnline) {
      try {
        const storagePath = `tickets/${ticketId}/attachments/${Date.now()}_${fileName.replace(/\s+/g, '_')}`;
        const storageRef = ref(storage, storagePath);
        const snapshot = await uploadBytes(storageRef, file, { contentType: fileType });
        const url = await getDownloadURL(snapshot.ref);
        return { url, storagePath, type: fileType, size: fileSize, name: fileName };
      } catch (err) {
        console.warn('Fallo subida de adjunto a Firebase Storage:', err);
      }
    }

    // Fallback: si es imagen y menor a 2MB, convertir a Data URL permanente para evitar ERR_FILE_NOT_FOUND al recargar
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
          storagePath: `local://tickets/${ticketId}/attachments/${fileName}`,
          type: fileType,
          size: fileSize,
          name: fileName
        };
      } catch (_) {}
    }

    const localUrl = URL.createObjectURL(file);
    return {
      url: localUrl,
      storagePath: `local://tickets/${ticketId}/attachments/${fileName}`,
      type: fileType,
      size: fileSize,
      name: fileName
    };
  },


  // 3. Subir pista de audio dictada
  async uploadAudio(ticketId: string, audioBlob: Blob): Promise<{ audioUrl: string; storagePath: string }> {
    if (isFirebaseOnline) {
      try {
        const storagePath = `tickets/${ticketId}/voice_${Date.now()}.webm`;
        const storageRef = ref(storage, storagePath);
        const snapshot = await uploadBytes(storageRef, audioBlob, {
          contentType: audioBlob.type || 'audio/webm'
        });
        const audioUrl = await getDownloadURL(snapshot.ref);
        return { audioUrl, storagePath };
      } catch (err) {
        console.warn('Fallo subida de audio a Firebase Storage:', err);
      }
    }

    const localUrl = URL.createObjectURL(audioBlob);
    return {
      audioUrl: localUrl,
      storagePath: `local://tickets/${ticketId}/voice.webm`
    };
  },

  // 4. Crear Ticket
  async createTicket(ticket: Ticket): Promise<void> {
    const now = new Date().toISOString();
    const enrichedTicket: Ticket = {
      ...ticket,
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
    actor: string | { id: string; name: string; email?: string; role: 'user' | 'dev' }
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    const actorId = typeof actor === 'string' ? actor : actor.id;
    const actorName = typeof actor === 'string' ? (actor === 'dev_1' ? 'Tech Lead' : 'Usuario') : actor.name;
    const actorRole = typeof actor === 'string' ? (actor === 'dev_1' ? 'dev' : 'user') : actor.role;
    const actorEmail = typeof actor === 'string' ? undefined : actor.email;

    // Detectar hitos de SLA
    const slaMilestones: { takenAt?: string; firstResolvedAt?: string; finalResolvedAt?: string } = {};
    if (newStatus === 'en_revision' || newStatus === 'requiere_info' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado') {
      slaMilestones.takenAt = updatedAt;
    }
    if (newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado') {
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
          lastActorRole: actorRole,
          lastActorName: actorName,
          lastActorEmail: actorEmail || null,
          lastActivityAt: updatedAt,
          lastActivityType: 'status_change',
          lastUpdatedByEmail: actorEmail || null,
          updatedAt
        };

        // En Firestore, sólo setear si aún no existen para no sobreescribir la fecha original
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const currentData = docSnap.data() as Ticket;
          if (!currentData.takenAt && slaMilestones.takenAt) {
            updatePayload.takenAt = slaMilestones.takenAt;
          }
          if (!currentData.firstResolvedAt && slaMilestones.firstResolvedAt) {
            updatePayload.firstResolvedAt = slaMilestones.firstResolvedAt;
          }
          if (slaMilestones.finalResolvedAt) {
            updatePayload.finalResolvedAt = slaMilestones.finalResolvedAt;
          }

          // Gestión de acumulación de tiempo en cliente
          const wasInClientState = currentData.status === 'requiere_info' || currentData.status === 'validar_usuario';
          const isEnteringClientState = newStatus === 'requiere_info' || newStatus === 'validar_usuario';

          let accumulatedClientWait = currentData.clientWaitTimeMs || 0;
          if (wasInClientState && currentData.clientEnteredAt) {
            const entered = new Date(currentData.clientEnteredAt).getTime();
            const nowTime = new Date(updatedAt).getTime();
            if (nowTime > entered) {
              accumulatedClientWait += (nowTime - entered);
            }
          }
          updatePayload.clientWaitTimeMs = accumulatedClientWait;

          if (isEnteringClientState) {
            updatePayload.clientEnteredAt = updatedAt;
          } else {
            updatePayload.clientEnteredAt = null;
          }
        }

        await updateDoc(docRef, updatePayload);
        return;
      } catch (e) {
        console.warn('Error Firestore updateStatus:', e);
      }
    }

    const tickets = this.getLocalTickets();
    const idx = tickets.findIndex(t => t.id === ticketId);
    if (idx !== -1) {
      const oldStatus = tickets[idx].status;

      // Gestión de tiempo en cliente local
      const wasInClientState = oldStatus === 'requiere_info' || oldStatus === 'validar_usuario';
      const isEnteringClientState = newStatus === 'requiere_info' || newStatus === 'validar_usuario';

      let accumulatedClientWait = tickets[idx].clientWaitTimeMs || 0;
      if (wasInClientState && tickets[idx].clientEnteredAt) {
        const entered = new Date(tickets[idx].clientEnteredAt!).getTime();
        const nowTime = new Date(updatedAt).getTime();
        if (nowTime > entered) {
          accumulatedClientWait += (nowTime - entered);
        }
      }
      tickets[idx].clientWaitTimeMs = accumulatedClientWait;

      if (isEnteringClientState) {
        tickets[idx].clientEnteredAt = updatedAt;
      } else {
        tickets[idx].clientEnteredAt = undefined;
      }

      tickets[idx].status = newStatus;
      tickets[idx].lastActorRole = actorRole;
      tickets[idx].lastActorName = actorName;
      tickets[idx].lastActorEmail = actorEmail;
      tickets[idx].lastActivityAt = updatedAt;
      tickets[idx].lastActivityType = 'status_change';
      tickets[idx].lastUpdatedByEmail = actorEmail;
      tickets[idx].updatedAt = updatedAt;

      if (!tickets[idx].takenAt && slaMilestones.takenAt) {
        tickets[idx].takenAt = slaMilestones.takenAt;
      }
      if (!tickets[idx].firstResolvedAt && slaMilestones.firstResolvedAt) {
        tickets[idx].firstResolvedAt = slaMilestones.firstResolvedAt;
      }
      if (slaMilestones.finalResolvedAt) {
        tickets[idx].finalResolvedAt = slaMilestones.finalResolvedAt;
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
        createdAt: updatedAt
      });

      window.dispatchEvent(new Event('ticketator_storage_updated'));
    }
  },

  // 8. Comentarios (con soporte opcional de cambio de estado atómico)
  async addComment(comment: TicketComment, newStatus?: TicketStatus): Promise<void> {
    const sanitizedComment = JSON.parse(JSON.stringify(comment));
    const now = comment.createdAt || new Date().toISOString();

    if (isFirebaseOnline) {
      try {
        const commentsRef = collection(db, 'tickets', comment.ticketId, 'comments');
        await addDoc(commentsRef, sanitizedComment);

        // Actualizar datos del ticket principal
        const ticketRef = doc(db, 'tickets', comment.ticketId);
        const updateData: any = {
          lastActorRole: comment.authorRole,
          lastActorName: comment.authorName,
          lastActorEmail: comment.authorEmail || null,
          lastActivityAt: now,
          lastActivityType: newStatus ? 'status_change' : 'comment',
          lastUpdatedByEmail: comment.authorEmail || null,
          updatedAt: now
        };

        // Si comenta un dev y el caso no estaba marcado como tomado, marcarlo como tomado
        if (comment.authorRole === 'dev') {
          const docSnap = await getDoc(ticketRef);
          if (docSnap.exists() && !docSnap.data().takenAt) {
            updateData.takenAt = now;
          }
        }

        if (newStatus) {
          updateData.status = newStatus;
          updateData.statusChangeCommentId = comment.id;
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
      if (newStatus) {
        tickets[tIdx].status = newStatus;
        tickets[tIdx].statusChangeCommentId = comment.id;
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

  // 9. Borrar comentario propio
  async deleteComment(ticketId: string, commentId: string): Promise<void> {
    if (isFirebaseOnline) {
      try {
        const commentDocRef = doc(db, 'tickets', ticketId, 'comments', commentId);
        await deleteDoc(commentDocRef);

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

  subscribeComments(ticketId: string, callback: (comments: TicketComment[]) => void): () => void {
    if (isFirebaseOnline) {
      try {
        const q = query(collection(db, 'tickets', ticketId, 'comments'), orderBy('createdAt', 'asc'));
        return onSnapshot(q, (snapshot) => {
          const list: TicketComment[] = [];
          snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() } as TicketComment));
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
  async getCompanies(): Promise<string[]> {
    const defaultCompanies = ['ArtBPO', 'Ticketator', 'CRM Comercial', 'Portal Clientes', 'Facturación'];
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
          return Array.from(new Set([...defaultCompanies, ...list]));
        }
      } catch (e) {
        console.warn('Error obteniendo empresas de Firestore:', e);
      }
    }

    const local = localStorage.getItem('ticketator_companies');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        return Array.from(new Set([...defaultCompanies, ...parsed]));
      } catch {}
    }
    return defaultCompanies;
  },

  async addCompany(name: string): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) return;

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
    if (!companies.includes(cleanName)) {
      companies.push(cleanName);
      localStorage.setItem('ticketator_companies', JSON.stringify(companies));
    }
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
