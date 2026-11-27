import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ticket, TicketComment } from '../types/ticket';
import { computeNextInReviewFields } from './ticketInReviewService';
import {
  computeAccumulatedClientWaitMs,
  getLocalComments,
  getLocalTickets,
  isFirebaseConnected,
  saveLocalComments,
  saveLocalTickets
} from './ticketLocalStore';

export const ticketDeployService = {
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

    if (isFirebaseConnected()) {
      try {
        const batch = writeBatch(db);

        const batchDocRef = doc(db, 'deploy_batches', batchId);
        const batchPayload = {
          id: batchId,
          releaseNotes: releaseNotes.trim(),
          deployVersion: versionClean || null,
          actorId: actor.id,
          actorName,
          actorEmail: actorEmail || null,
          createdAt: updatedAt,
          tickets: ticketsToDeploy.map((t) => ({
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

        for (const ticket of ticketsToDeploy) {
          const ticketRef = doc(db, 'tickets', ticket.id);
          const accumulatedClientWait = computeAccumulatedClientWaitMs(ticket, updatedAt);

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

          if (!ticket.takenAt) updatePayload.takenAt = updatedAt;
          if (!ticket.firstResolvedAt) updatePayload.firstResolvedAt = updatedAt;
          if (ticket.status === 'en_revision') {
            const nextInReview = computeNextInReviewFields(ticket, 'validar_usuario', updatedAt);
            updatePayload.inReviewSegments = nextInReview.inReviewSegments;
            updatePayload.inReviewPaused = false;
            updatePayload.inReviewPausedAt = null;
            updatePayload.inReviewTotalMs = nextInReview.inReviewTotalMs;
          }

          batch.update(ticketRef, updatePayload);

          const singleLineVersion = versionClean
            ? versionClean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' • ')
            : '';

          let commentBody = `🚀 **Solución Desplegada a Producción**\n\nEl requerimiento fue implementado y se encuentra listo para validación.`;
          if (singleLineVersion) {
            commentBody += `\n\n📌 **Versión Desplegada:** \`${singleLineVersion}\``;
          }
          if (releaseNotes.trim()) {
            commentBody += `\n\n📝 **Notas del Despliegue:**\n${releaseNotes.trim()}`;
          }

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

    const tickets = getLocalTickets();
    for (const ticketToDeploy of ticketsToDeploy) {
      const idx = tickets.findIndex((t) => t.id === ticketToDeploy.id);
      if (idx !== -1) {
        tickets[idx].clientWaitTimeMs = computeAccumulatedClientWaitMs(tickets[idx], updatedAt);
        tickets[idx].status = 'validar_usuario';
        tickets[idx].waitingFor = 'user';
        tickets[idx].batchDeployId = batchId;
        if (versionClean) tickets[idx].deployVersion = versionClean;
        tickets[idx].updatedAt = updatedAt;
        tickets[idx].lastActivityAt = updatedAt;
        tickets[idx].lastActivityType = 'status_change';
        tickets[idx].clientEnteredAt = updatedAt;
        tickets[idx].lastActorRole = actor.role;
        tickets[idx].lastActorName = actorName;
        tickets[idx].lastActorEmail = actorEmail;
        tickets[idx].commentCount = (tickets[idx].commentCount || 0) + 1;
        if (!tickets[idx].firstResolvedAt) tickets[idx].firstResolvedAt = updatedAt;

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
        const comments = getLocalComments(ticketToDeploy.id);
        comments.push(deployComment);
        saveLocalComments(ticketToDeploy.id, comments);
      }
    }
    saveLocalTickets(tickets);
    for (const ticket of ticketsToDeploy) {
      window.dispatchEvent(new CustomEvent('ticketator_comment_added', { detail: { ticketId: ticket.id } }));
    }
    return batchId;
  }
};
