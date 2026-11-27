import { collection, deleteDoc, doc, getDoc, getDocs, increment, onSnapshot, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { ClarificationRequest, Ticket, TicketComment, TicketStatus } from '../types/ticket';
import { getWaitingForAfterComment } from '../utils/ticketFlow';
import {
  computeAccumulatedClientWaitMs,
  getLocalComments,
  getLocalTickets,
  isFirebaseConnected,
  saveLocalComments,
  saveLocalTickets
} from './ticketLocalStore';

export function buildTicketPatchForComment(
  currentTicket: Ticket | undefined,
  comment: TicketComment,
  newStatus: TicketStatus | undefined,
  now: string
): Partial<Ticket> {
  const waitingFor = getWaitingForAfterComment(comment.authorRole, newStatus);
  const patch: Partial<Ticket> = {
    waitingFor,
    clientEnteredAt: waitingFor === 'user' ? now : undefined,
    lastActorRole: comment.authorRole,
    lastActorName: comment.authorName,
    lastActorEmail: comment.authorEmail,
    lastActivityAt: now,
    lastActivityType: newStatus ? 'status_change' : 'comment',
    lastUpdatedByEmail: comment.authorEmail,
    updatedAt: now
  };

  if (currentTicket) {
    patch.clientWaitTimeMs = computeAccumulatedClientWaitMs(currentTicket, now);
    if (comment.authorRole === 'dev' && !currentTicket.takenAt) {
      patch.takenAt = now;
    }
  }

  if (comment.clarificationRequest) {
    patch.activeClarification = comment.clarificationRequest;
  }

  if (newStatus) {
    patch.status = newStatus;
    patch.statusChangeCommentId = comment.id;
    if (
      comment.authorRole === 'dev' &&
      !currentTicket?.firstResolvedAt &&
      (newStatus === 'pendiente_despliegue' || newStatus === 'validar_usuario' || newStatus === 'resuelto' || newStatus === 'cerrado')
    ) {
      patch.firstResolvedAt = now;
    }
    if (newStatus === 'resuelto' || (newStatus === 'cerrado' && currentTicket?.status !== 'resuelto')) {
      patch.finalResolvedAt = now;
    } else if (newStatus === 'cerrado' && !currentTicket?.finalResolvedAt) {
      patch.finalResolvedAt = currentTicket?.lastActivityAt || currentTicket?.updatedAt || now;
    }
  }

  return patch;
}

export const ticketCommentsService = {
  async addComment(comment: TicketComment, newStatus?: TicketStatus): Promise<void> {
    if (newStatus === 'en_revision' && comment.authorRole !== 'dev') {
      throw new Error('Solo el desarrollador puede cambiar el estado a En Revisión.');
    }

    const sanitizedComment = JSON.parse(JSON.stringify(comment));
    const now = comment.createdAt || new Date().toISOString();

    if (isFirebaseConnected()) {
      try {
        const commentDocRef = doc(db, 'tickets', comment.ticketId, 'comments', comment.id);
        await setDoc(commentDocRef, sanitizedComment);

        const ticketRef = doc(db, 'tickets', comment.ticketId);
        const docSnap = await getDoc(ticketRef);
        const currentData = docSnap.exists() ? (docSnap.data() as Ticket) : undefined;
        const patch = buildTicketPatchForComment(currentData, comment, newStatus, now);

        const updateData: Record<string, any> = {
          ...patch,
          lastActorEmail: patch.lastActorEmail ?? null,
          lastUpdatedByEmail: patch.lastUpdatedByEmail ?? null,
          clientEnteredAt: patch.clientEnteredAt ?? null,
          commentCount: increment(1)
        };

        await updateDoc(ticketRef, updateData);
        return;
      } catch (e) {
        console.warn('Error Firestore addComment:', e);
      }
    }

    const comments = getLocalComments(comment.ticketId);
    comments.push(sanitizedComment);
    saveLocalComments(comment.ticketId, comments);

    const tickets = getLocalTickets();
    const tIdx = tickets.findIndex((t) => t.id === comment.ticketId);
    if (tIdx !== -1) {
      const patch = buildTicketPatchForComment(tickets[tIdx], comment, newStatus, now);
      tickets[tIdx] = {
        ...tickets[tIdx],
        ...patch,
        commentCount: (tickets[tIdx].commentCount || 0) + 1
      };
      saveLocalTickets(tickets);
    }

    window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId: comment.ticketId } }));
  },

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

    await ticketCommentsService.addComment(newComment, 'requiere_info');
  },

  async answerClarificationRequest(params: {
    ticket: Ticket;
    user: { id: string; name: string; email?: string };
    answers: Record<string, string>;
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

    await ticketCommentsService.addComment(newComment, 'abierto');
  },

  async deleteComment(ticketId: string, commentId: string): Promise<void> {
    if (isFirebaseConnected()) {
      try {
        const commentDocRef = doc(db, 'tickets', ticketId, 'comments', commentId);
        const directSnap = await getDoc(commentDocRef);

        if (directSnap.exists()) {
          await deleteDoc(commentDocRef);
        } else {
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
            await deleteDoc(commentDocRef);
          }
        }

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

    const comments = getLocalComments(ticketId);
    const updatedComments = comments.filter((c) => c.id !== commentId);
    saveLocalComments(ticketId, updatedComments);

    const tickets = getLocalTickets();
    const tIdx = tickets.findIndex((t) => t.id === ticketId);
    if (tIdx !== -1) {
      tickets[tIdx].commentCount = Math.max(0, (tickets[tIdx].commentCount || 1) - 1);
      saveLocalTickets(tickets);
    }

    window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId } }));
  },

  async getComments(ticketId: string): Promise<TicketComment[]> {
    if (isFirebaseConnected()) {
      const q = query(collection(db, 'tickets', ticketId, 'comments'), orderBy('createdAt', 'asc'));
      const snapshot = await getDocs(q);
      const list: TicketComment[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ ...docSnap.data(), id: docSnap.id } as TicketComment);
      });
      return list;
    }
    return getLocalComments(ticketId);
  },

  subscribeComments(
    ticketId: string,
    callback: (comments: TicketComment[]) => void,
    onError?: (error: Error) => void
  ): () => void {
    if (isFirebaseConnected()) {
      try {
        const q = query(collection(db, 'tickets', ticketId, 'comments'), orderBy('createdAt', 'asc'));
        return onSnapshot(
          q,
          (snapshot) => {
            const list: TicketComment[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              list.push({ ...data, id: docSnap.id } as TicketComment);
            });
            callback(list);
          },
          (err) => {
            console.error('Error en suscripción de comentarios Firestore:', err);
            onError?.(err);
          }
        );
      } catch (e: any) {
        console.error('Error suscribiendo comentarios Firestore:', e);
        onError?.(e instanceof Error ? e : new Error(String(e)));
        return () => {};
      }
    }

    const handler = (e: any) => {
      if (!e.detail || e.detail.ticketId === ticketId) {
        callback(getLocalComments(ticketId));
      }
    };

    window.addEventListener('ticketator_comment_added', handler);
    callback(getLocalComments(ticketId));

    return () => {
      window.removeEventListener('ticketator_comment_added', handler);
    };
  }
};
