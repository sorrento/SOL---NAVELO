import { collection, doc, getDoc, getDocs, orderBy, query, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { InReviewSegment, Ticket, TicketComment, TicketStatus } from '../types/ticket';
import { reconstructInReviewSegmentsFromComments, sumClosedSegmentsMs } from '../utils/inReviewTimeUtils';
import { getLocalComments, getLocalTickets, isFirebaseConnected, saveLocalTickets } from './ticketLocalStore';

export function computeNextInReviewFields(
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

export const ticketInReviewService = {
  async toggleInReviewPause(ticketId: string, pause: boolean): Promise<void> {
    const nowIso = new Date().toISOString();

    if (isFirebaseConnected()) {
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

    const tickets = getLocalTickets();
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
      saveLocalTickets(tickets);
    }
  },

  async backfillHistoricalInReviewSegments(options?: {
    force?: boolean;
    onProgress?: (done: number, total: number) => void;
  }): Promise<{ processed: number; updated: number; cappedCount: number }> {
    const force = Boolean(options?.force);

    if (isFirebaseConnected()) {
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

    const tickets = getLocalTickets();
    let processed = 0;
    let updated = 0;
    let cappedCount = 0;
    for (let i = 0; i < tickets.length; i++) {
      if (!force && Array.isArray(tickets[i].inReviewSegments)) continue;
      const comments = getLocalComments(tickets[i].id);
      const res = reconstructInReviewSegmentsFromComments(tickets[i], comments);
      tickets[i].inReviewSegments = res.segments;
      tickets[i].inReviewTotalMs = sumClosedSegmentsMs(res.segments);
      cappedCount += res.cappedCount;
      updated += 1;
      processed += 1;
      options?.onProgress?.(processed, tickets.length);
    }
    saveLocalTickets(tickets);
    return { processed, updated, cappedCount };
  }
};
