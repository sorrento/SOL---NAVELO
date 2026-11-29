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
import { QuoteOption, Ticket, TicketAttachment, TicketChecklistItem, TicketComment, TicketStatus } from '../types/ticket';
import { Role } from '../types/user';
import { getTicketWaitingFor, getWaitingForAfterStatusChange } from '../utils/ticketFlow';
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
    await updateDoc(doc(db, 'tickets', ticketId), { ...firestoreFields, updatedAt });
  }

  const tickets = getLocalTickets().map((t) => (t.id === ticketId ? localUpdater(t, updatedAt) : t));
  saveLocalTickets(tickets);
}

export function buildStatusTransitionPatch(
  currentTicket: Ticket | undefined,
  newStatus: TicketStatus,
  actor: { id: string; name: string; email?: string; role: Role },
  updatedAt: string,
  suppressEmail: boolean,
  targetRole?: 'captain' | 'owner' | 'tech'
): Record<string, any> {
  const patch: Record<string, any> = {
    status: newStatus,
    lastActorId: actor.id,
    lastActorRole: actor.role,
    lastActorName: actor.name,
    lastActorEmail: actor.email,
    lastActivityAt: updatedAt,
    lastActivityType: 'status_change',
    lastUpdatedByEmail: actor.email,
    suppressEmail,
    updatedAt
  };

  if (!currentTicket) return patch;

  const waitingFor = getWaitingForAfterStatusChange(currentTicket, newStatus, targetRole);
  patch.waitingFor = waitingFor;
  patch.clientWaitTimeMs = computeAccumulatedClientWaitMs(currentTicket, updatedAt);
  patch.clientEnteredAt = waitingFor === 'captain' ? updatedAt : undefined;

  if (
    !currentTicket.takenAt &&
    ['needs_info', 'tech_review', 'quote_approval', 'in_execution', 'captain_validation', 'closed', 'rejected'].includes(newStatus)
  ) {
    patch.takenAt = updatedAt;
  }
  if (
    !currentTicket.firstResolvedAt &&
    ['quote_approval', 'in_execution', 'captain_validation', 'closed'].includes(newStatus)
  ) {
    patch.firstResolvedAt = updatedAt;
  }
  if (newStatus === 'closed' || newStatus === 'rejected') {
    patch.finalResolvedAt = updatedAt;
  }

  if (currentTicket.status !== newStatus) {
    const nextInReview = computeNextInReviewFields(currentTicket, newStatus, updatedAt);
    patch.inReviewSegments = nextInReview.inReviewSegments;
    patch.inReviewPaused = nextInReview.inReviewPaused;
    patch.inReviewPausedAt = nextInReview.inReviewPausedAt;
    patch.inReviewTotalMs = nextInReview.inReviewTotalMs;
  }

  return patch;
}

export const ticketService = {
  ...ticketStorageService,
  ...ticketCommentsService,
  ...ticketCatalogService,
  ...ticketDeployService,
  ...ticketInReviewService,

  async getNextTicketId(): Promise<string> {
    if (isFirebaseConnected()) {
      const counterRef = doc(db, 'system', 'ticket_counter');
      const nextNumber = await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(counterRef);
        const current = counterDoc.exists() ? counterDoc.data().current || 0 : 0;
        const next = current + 1;
        transaction.set(counterRef, { current: next, updatedAt: new Date().toISOString() }, { merge: true });
        return next;
      });
      return `NAV-${String(nextNumber).padStart(4, '0')}`;
    }

    const localCounter = parseInt(localStorage.getItem('navelo_local_counter') || '100', 10) + 1;
    localStorage.setItem('navelo_local_counter', localCounter.toString());
    return `NAV-${String(localCounter).padStart(4, '0')}`;
  },

  async createTicket(ticket: Ticket): Promise<void> {
    const now = new Date().toISOString();
    const enrichedTicket: Ticket = {
      ...ticket,
      waitingFor: ticket.waitingFor || getTicketWaitingFor(ticket),
      lastActorRole: ticket.lastActorRole || 'captain',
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

  async updateTicketStatus(
    ticketId: string,
    newStatus: TicketStatus,
    actor: string | { id: string; name: string; email?: string; role: Role },
    options: { suppressEmail?: boolean; targetRole?: 'captain' | 'owner' | 'tech'; note?: string } = {}
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    const actorId = typeof actor === 'string' ? actor : actor.id;
    const actorName = typeof actor === 'string' ? 'Fleet Manager' : actor.name;
    const actorRole: Role = typeof actor === 'string' ? 'owner' : actor.role;
    const actorEmail = typeof actor === 'string' ? undefined : actor.email;

    if (newStatus === 'closed' && actorRole !== 'captain') {
      throw new Error('Only the vessel Captain can confirm receipt/repair and close the request.');
    }

    const suppressAutoClose = options.suppressEmail === true || actorId === 'system_auto_close';
    const normalizedActor = { id: actorId, name: actorName, email: actorEmail, role: actorRole };

    if (isFirebaseConnected()) {
      const docRef = doc(db, 'tickets', ticketId);
      const docSnap = await getDoc(docRef);
      const currentData = docSnap.exists() ? (docSnap.data() as Ticket) : undefined;
      const patch = buildStatusTransitionPatch(
        currentData,
        newStatus,
        normalizedActor,
        updatedAt,
        suppressAutoClose,
        options.targetRole
      );

      const updatePayload: Record<string, any> = {
        ...patch,
        lastActorEmail: patch.lastActorEmail ?? null,
        lastUpdatedByEmail: patch.lastUpdatedByEmail ?? null,
        clientEnteredAt: patch.clientEnteredAt ?? null
      };

      let statusChangeComment: TicketComment | undefined;
      if (currentData) {
        statusChangeComment = {
          id: `cmt_${Date.now()}`,
          ticketId,
          authorId: actorId,
          authorName: actorName,
          authorEmail: actorEmail,
          authorRole: actorRole,
          content: options.note || `Updated status to **${newStatus}**`,
          statusChange: { from: currentData.status, to: newStatus },
          suppressEmail: true,
          createdAt: updatedAt
        };
        updatePayload.commentCount = (currentData.commentCount || 0) + 1;
        updatePayload.statusChangeCommentId = statusChangeComment.id;
      }

      const batch = writeBatch(db);
      batch.update(docRef, updatePayload);
      if (statusChangeComment) {
        batch.set(doc(db, 'tickets', ticketId, 'comments', statusChangeComment.id), JSON.parse(JSON.stringify(statusChangeComment)));
      }
      await batch.commit();
      return;
    }

    const tickets = getLocalTickets();
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx !== -1) {
      const oldStatus = tickets[idx].status;
      const patch = buildStatusTransitionPatch(
        tickets[idx],
        newStatus,
        normalizedActor,
        updatedAt,
        suppressAutoClose,
        options.targetRole
      );
      tickets[idx] = {
        ...tickets[idx],
        ...patch,
        inReviewPausedAt: undefined
      };

      saveLocalTickets(tickets);
      await ticketCommentsService.addComment({
        id: `cmt_${Date.now()}`,
        ticketId,
        authorId: actorId,
        authorName: actorName,
        authorEmail: actorEmail,
        authorRole: actorRole,
        content: options.note || `Updated status to **${newStatus}**`,
        statusChange: { from: oldStatus, to: newStatus },
        suppressEmail: true,
        createdAt: updatedAt
      });
    }
  },

  async addQuoteOption(
    ticketId: string,
    quote: QuoteOption,
    actor: { id: string; name: string; email?: string; role: Role }
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    const tickets = getLocalTickets();
    const target = tickets.find((t) => t.id === ticketId);
    const nextQuotes = [...(target?.quotes || []), quote];

    await updateTicketFields(
      ticketId,
      {
        quotes: nextQuotes,
        status: 'quote_approval',
        waitingFor: 'owner',
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'quote'
      },
      (t) => ({
        ...t,
        quotes: [...(t.quotes || []), quote],
        status: 'quote_approval',
        waitingFor: 'owner',
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'quote',
        updatedAt
      })
    );

    await ticketCommentsService.addComment({
      id: `cmt_${Date.now()}`,
      ticketId,
      authorId: actor.id,
      authorName: actor.name,
      authorEmail: actor.email,
      authorRole: actor.role,
      content: `Submitted quote from **${quote.supplier}**: **${quote.currency} ${quote.amount.toLocaleString()}**${quote.leadTime ? ` (Lead time: ${quote.leadTime})` : ''}. Routed to **Owner** for approval.`,
      suppressEmail: true,
      createdAt: updatedAt
    });
  },

  async approveQuoteOption(
    ticketId: string,
    quoteId: string,
    actor: { id: string; name: string; email?: string; role: Role }
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    const tickets = getLocalTickets();
    const target = tickets.find((t) => t.id === ticketId);
    const updatedQuotes = (target?.quotes || []).map((q) => ({
      ...q,
      status: q.id === quoteId ? ('approved' as const) : ('rejected' as const)
    }));
    const approvedQuote = updatedQuotes.find((q) => q.id === quoteId);

    await updateTicketFields(
      ticketId,
      {
        quotes: updatedQuotes,
        approvedQuoteId: quoteId,
        status: 'in_execution',
        waitingFor: 'tech',
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'quote'
      },
      (t) => ({
        ...t,
        quotes: (t.quotes || []).map((q) => ({
          ...q,
          status: q.id === quoteId ? ('approved' as const) : ('rejected' as const)
        })),
        approvedQuoteId: quoteId,
        status: 'in_execution',
        waitingFor: 'tech',
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'quote',
        updatedAt
      })
    );

    await ticketCommentsService.addComment({
      id: `cmt_${Date.now()}`,
      ticketId,
      authorId: actor.id,
      authorName: actor.name,
      authorEmail: actor.email,
      authorRole: actor.role,
      content: approvedQuote
        ? `Approved quote from **${approvedQuote.supplier}** (**${approvedQuote.currency} ${approvedQuote.amount.toLocaleString()}**). Routed to **Tech Dept** for execution.`
        : `Approved selected quote. Routed to **Tech Dept** for execution.`,
      suppressEmail: true,
      createdAt: updatedAt
    });
  },

  async rejectRequestWithReason(
    ticketId: string,
    reason: string,
    actor: { id: string; name: string; email?: string; role: Role }
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    await updateTicketFields(
      ticketId,
      {
        status: 'rejected',
        waitingFor: 'none',
        rejectionReason: reason,
        finalResolvedAt: updatedAt,
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'status_change'
      },
      (t) => ({
        ...t,
        status: 'rejected',
        waitingFor: 'none',
        rejectionReason: reason,
        finalResolvedAt: updatedAt,
        lastActorRole: actor.role,
        lastActorName: actor.name,
        lastActorEmail: actor.email,
        lastActivityAt: updatedAt,
        lastActivityType: 'status_change',
        updatedAt
      })
    );

    await ticketCommentsService.addComment({
      id: `cmt_${Date.now()}`,
      ticketId,
      authorId: actor.id,
      authorName: actor.name,
      authorEmail: actor.email,
      authorRole: actor.role,
      content: `Request **rejected**: ${reason}`,
      suppressEmail: true,
      createdAt: updatedAt
    });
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
      const ticketRef = doc(db, 'tickets', ticketId);
      const snap = await getDoc(ticketRef);
      if (snap.exists()) {
        const currentAtts: TicketAttachment[] = snap.data().attachments || [];
        await updateDoc(ticketRef, {
          attachments: currentAtts.filter((a) => a.id !== attachmentId),
          updatedAt
        });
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

  checkAndSendClientReminders: ticketMaintenanceService.checkAndSendClientReminders,
  getLocalTickets,
  getLocalComments
};
