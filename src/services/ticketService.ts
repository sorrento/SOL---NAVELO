import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import { db, getApiAuthHeaders, getApiUrl } from '../config/firebase';
import { Ticket, TicketAttachment, TicketChecklistItem, TicketComment, TicketStatus } from '../types/ticket';
import { getWaitingForAfterStatusChange } from '../utils/ticketFlow';
import { ticketCatalogService } from './ticketCatalogService';
import { ticketCommentsService } from './ticketCommentsService';
import { ticketDeployService } from './ticketDeployService';
import { computeNextInReviewFields, ticketInReviewService } from './ticketInReviewService';
import {
  checkFirebaseConnection,
  computeAccumulatedClientWaitMs,
  getLocalComments,
  getLocalTickets,
  isFirebaseConnected,
  LOCAL_COMMENTS_KEY,
  saveLocalTickets
} from './ticketLocalStore';
import { ticketMaintenanceService } from './ticketMaintenanceService';
import { MAX_ATTACHMENT_SIZE_BYTES, MAX_ATTACHMENT_SIZE_MB, ticketStorageService } from './ticketStorageService';

export { checkFirebaseConnection, MAX_ATTACHMENT_SIZE_BYTES, MAX_ATTACHMENT_SIZE_MB };

async function updateTicketFields(
  ticketId: string,
  firestoreFields: Record<string, any>,
  localUpdater: (ticket: Ticket, updatedAt: string) => Ticket
): Promise<void> {
  const updatedAt = new Date().toISOString();

  if (isFirebaseConnected()) {
    try {
      await updateDoc(doc(db, 'tickets', ticketId), { ...firestoreFields, updatedAt });
    } catch (e) {
      console.warn('Error actualizando ticket en Firestore:', e);
    }
  }

  const tickets = getLocalTickets().map((t) => (t.id === ticketId ? localUpdater(t, updatedAt) : t));
  saveLocalTickets(tickets);
}

export const ticketService = {
  ...ticketStorageService,
  ...ticketCommentsService,
  ...ticketCatalogService,
  ...ticketDeployService,
  ...ticketInReviewService,

  async getNextTicketId(): Promise<string> {
    if (isFirebaseConnected()) {
      try {
        const counterRef = doc(db, 'system', 'ticket_counter');
        const nextNumber = await runTransaction(db, async (transaction) => {
          const counterDoc = await transaction.get(counterRef);
          const current = counterDoc.exists() ? counterDoc.data().current || 0 : 0;
          const next = current + 1;
          transaction.set(counterRef, { current: next, updatedAt: new Date().toISOString() }, { merge: true });
          return next;
        });
        return `TCK-${String(nextNumber).padStart(4, '0')}`;
      } catch (err) {
        console.warn('Error en runTransaction contador Firestore, recurriendo a local:', err);
      }
    }

    const localCounter = parseInt(localStorage.getItem('ticketator_local_counter') || '0', 10) + 1;
    localStorage.setItem('ticketator_local_counter', localCounter.toString());
    return `TCK-${String(localCounter).padStart(4, '0')}`;
  },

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
      lastUpdatedByEmail: ticket.lastUpdatedByEmail || ticket.authorEmail
    };

    const sanitizedTicket = JSON.parse(JSON.stringify(enrichedTicket));

    if (isFirebaseConnected()) {
      try {
        await setDoc(doc(db, 'tickets', ticket.id), sanitizedTicket);
        return;
      } catch (e) {
        console.error('Error en Firestore createTicket:', e);
        throw e;
      }
    }

    saveLocalTickets([sanitizedTicket, ...getLocalTickets()]);
  },

  async triggerGeminiHttpProcessing(ticketId: string, ticketData: any) {
    const endpoint = getApiUrl('/api/v1/ai/process-ticket');
    try {
      const headers = await getApiAuthHeaders({ 'Content-Type': 'application/json' });
      await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ticketId, ticketData })
      });
      console.log('✅ Invocación a Gemini API completada');
    } catch {
      console.log('ℹ️ La Cloud Function se ejecutará mediante el trigger nativo de Firestore');
    }
  },

  subscribeTickets(callback: (tickets: Ticket[]) => void): () => void {
    if (isFirebaseConnected()) {
      try {
        const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
        return onSnapshot(q, (snapshot) => {
          const tickets: Ticket[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as Ticket;
            tickets.push({ ...data, id: data.id || docSnap.id });
          });
          callback(tickets);
        });
      } catch (e) {
        console.warn('Error en suscripción Firestore:', e);
      }
    }

    const notifyLocal = () => callback(getLocalTickets());
    window.addEventListener('ticketator_storage_updated', notifyLocal);
    window.addEventListener('storage', notifyLocal);
    notifyLocal();

    return () => {
      window.removeEventListener('ticketator_storage_updated', notifyLocal);
      window.removeEventListener('storage', notifyLocal);
    };
  },

  async archiveTicket(ticketId: string, actor?: { name?: string; email?: string }): Promise<void> {
    const archivedAt = new Date().toISOString();
    const archivedBy = actor?.name || 'Usuario';
    const archivedByEmail = actor?.email || '';

    const tickets = getLocalTickets().map((t) =>
      t.id === ticketId ? { ...t, archived: true, archivedAt, archivedBy, archivedByEmail, updatedAt: archivedAt } : t
    );
    saveLocalTickets(tickets);

    if (isFirebaseConnected()) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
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

  async restoreTicket(ticketId: string): Promise<void> {
    const updatedAt = new Date().toISOString();
    const tickets = getLocalTickets().map((t) =>
      t.id === ticketId
        ? { ...t, archived: false, archivedAt: undefined, archivedBy: undefined, archivedByEmail: undefined, updatedAt }
        : t
    );
    saveLocalTickets(tickets);

    if (isFirebaseConnected()) {
      try {
        await updateDoc(doc(db, 'tickets', ticketId), {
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

  async permanentlyDeleteTicket(ticketId: string): Promise<void> {
    saveLocalTickets(getLocalTickets().filter((t) => t.id !== ticketId));
    localStorage.removeItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`);

    if (isFirebaseConnected()) {
      try {
        await deleteDoc(doc(db, 'tickets', ticketId));
        console.log(`🗑️ Ticket #${ticketId} eliminado definitivamente de Firestore`);
      } catch (e) {
        console.error('Error eliminando definitivamente ticket en Firestore:', e);
        throw e;
      }
    }
  },

  async deleteTicket(ticketId: string, actor?: { name?: string; email?: string }): Promise<void> {
    return ticketService.archiveTicket(ticketId, actor);
  },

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

    const slaMilestones: { takenAt?: string; firstResolvedAt?: string; finalResolvedAt?: string } = {};
    if (['en_revision', 'requiere_info', 'pendiente_despliegue', 'validar_usuario', 'resuelto', 'cerrado'].includes(newStatus)) {
      slaMilestones.takenAt = updatedAt;
    }
    if (['pendiente_despliegue', 'validar_usuario', 'resuelto', 'cerrado'].includes(newStatus)) {
      slaMilestones.firstResolvedAt = updatedAt;
    }
    if (newStatus === 'resuelto' || newStatus === 'cerrado') {
      slaMilestones.finalResolvedAt = updatedAt;
    }

    const suppressAutoClose =
      options.suppressEmail === true ||
      actorId === 'system_auto_close' ||
      (newStatus === 'cerrado' && actorName.includes('Auto-cierre'));

    if (isFirebaseConnected()) {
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
          suppressEmail: suppressAutoClose,
          updatedAt
        };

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
          if (!currentData.takenAt && slaMilestones.takenAt) updatePayload.takenAt = slaMilestones.takenAt;
          if (!currentData.firstResolvedAt && slaMilestones.firstResolvedAt) updatePayload.firstResolvedAt = slaMilestones.firstResolvedAt;
          if (newStatus === 'resuelto' || (newStatus === 'cerrado' && currentData.status !== 'resuelto')) {
            updatePayload.finalResolvedAt = slaMilestones.finalResolvedAt;
          } else if (newStatus === 'cerrado' && !currentData.finalResolvedAt) {
            updatePayload.finalResolvedAt = currentData.lastActivityAt || currentData.updatedAt || updatedAt;
          }

          updatePayload.clientWaitTimeMs = computeAccumulatedClientWaitMs(currentData, updatedAt);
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
          batch.set(doc(db, 'tickets', ticketId, 'comments', statusChangeComment.id), JSON.parse(JSON.stringify(statusChangeComment)));
        }
        await batch.commit();
        return;
      } catch (e) {
        console.warn('Error Firestore updateStatus:', e);
      }
    }

    const tickets = getLocalTickets();
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx !== -1) {
      const oldStatus = tickets[idx].status;
      const oldLastActivityAt = tickets[idx].lastActivityAt;
      tickets[idx].waitingFor = getWaitingForAfterStatusChange(tickets[idx], newStatus);
      tickets[idx].clientWaitTimeMs = computeAccumulatedClientWaitMs(tickets[idx], updatedAt);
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
      tickets[idx].suppressEmail = suppressAutoClose;
      tickets[idx].updatedAt = updatedAt;

      if (!tickets[idx].takenAt && slaMilestones.takenAt) tickets[idx].takenAt = slaMilestones.takenAt;
      if (!tickets[idx].firstResolvedAt && slaMilestones.firstResolvedAt) tickets[idx].firstResolvedAt = slaMilestones.firstResolvedAt;
      if (newStatus === 'resuelto' || (newStatus === 'cerrado' && oldStatus !== 'resuelto')) {
        tickets[idx].finalResolvedAt = slaMilestones.finalResolvedAt;
      } else if (newStatus === 'cerrado' && !tickets[idx].finalResolvedAt) {
        tickets[idx].finalResolvedAt = oldLastActivityAt || tickets[idx].updatedAt || updatedAt;
      }

      saveLocalTickets(tickets);
      await ticketCommentsService.addComment({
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
    }
  },

  async updateTicketSubSection(ticketId: string, subSection?: string): Promise<void> {
    const clean = (subSection || '').trim();
    await updateTicketFields(ticketId, { subSection: clean || null }, (t, updatedAt) => ({
      ...t,
      subSection: clean || undefined,
      updatedAt
    }));
  },

  async updateTicketCompany(ticketId: string, companyName: string): Promise<void> {
    const clean = companyName.trim();
    if (clean) await ticketCatalogService.addCompany(clean);
    await updateTicketFields(ticketId, { companyName: clean || null }, (t, updatedAt) => ({
      ...t,
      companyName: clean || undefined,
      updatedAt
    }));
  },

  async updateAntigravityConversationId(ticketId: string, conversationId: string): Promise<void> {
    const clean = conversationId.trim();
    await updateTicketFields(ticketId, { antigravityConversationId: clean || null }, (t, updatedAt) => ({
      ...t,
      antigravityConversationId: clean || undefined,
      updatedAt
    }));
  },

  async updateTicketTitle(ticketId: string, title: string): Promise<void> {
    const clean = title.trim();
    if (!clean) return;
    await updateTicketFields(ticketId, { title: clean }, (t, updatedAt) => ({ ...t, title: clean, updatedAt }));
  },

  async updateTicketDescription(ticketId: string, description: string): Promise<void> {
    const clean = description.trim();
    await updateTicketFields(
      ticketId,
      { description: clean, rawInputText: clean, transcription: clean },
      (t, updatedAt) => ({ ...t, description: clean, rawInputText: clean, transcription: clean, updatedAt })
    );
  },

  async addAttachmentsToTicket(ticketId: string, newAttachments: TicketAttachment[]): Promise<void> {
    if (!newAttachments || newAttachments.length === 0) return;
    await updateTicketFields(
      ticketId,
      { attachments: arrayUnion(...newAttachments) },
      (t, updatedAt) => ({ ...t, attachments: [...(t.attachments || []), ...newAttachments], updatedAt })
    );
  },

  async removeAttachmentFromTicket(ticketId: string, attachmentId: string): Promise<void> {
    const updatedAt = new Date().toISOString();
    if (isFirebaseConnected()) {
      try {
        const ticketRef = doc(db, 'tickets', ticketId);
        const snap = await getDoc(ticketRef);
        if (snap.exists()) {
          const currentAtts: TicketAttachment[] = snap.data().attachments || [];
          await updateDoc(ticketRef, {
            attachments: currentAtts.filter((a) => a.id !== attachmentId),
            updatedAt
          });
        }
      } catch (e) {
        console.warn('Error eliminando adjunto en Firestore:', e);
      }
    }
    const tickets = getLocalTickets().map((t) =>
      t.id === ticketId
        ? { ...t, attachments: (t.attachments || []).filter((a) => a.id !== attachmentId), updatedAt }
        : t
    );
    saveLocalTickets(tickets);
  },

  async updateTicketChecklist(ticketId: string, checklist: TicketChecklistItem[]): Promise<void> {
    await updateTicketFields(ticketId, { checklist }, (t, updatedAt) => ({ ...t, checklist, updatedAt }));
  },

  async autoCloseResolvedTickets(tickets: Ticket[]): Promise<number> {
    return ticketMaintenanceService.autoCloseResolvedTickets(tickets, ticketService.updateTicketStatus);
  },

  checkAndSendClientReminders: ticketMaintenanceService.checkAndSendClientReminders,
  getLocalTickets,
  getLocalComments
};
