import { Ticket, TicketComment } from '../types/ticket';
import { getTicketWaitingFor } from '../utils/ticketFlow';

export const LOCAL_STORAGE_KEY = 'ticketator_local_tickets';
export const LOCAL_COMMENTS_KEY = 'ticketator_local_comments';

let firebaseOnline = false;

export const isFirebaseConnected = (): boolean => firebaseOnline;

export const checkFirebaseConnection = async (): Promise<boolean> => {
  try {
    if (import.meta.env.VITE_FIREBASE_API_KEY) {
      firebaseOnline = true;
      return true;
    }
  } catch (e) {
    console.warn('Usando almacenamiento local de respaldo');
  }
  firebaseOnline = false;
  return false;
};

export function getLocalTickets(): Ticket[] {
  const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalTickets(tickets: Ticket[]): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tickets));
  window.dispatchEvent(new Event('ticketator_storage_updated'));
}

export function getLocalComments(ticketId: string): TicketComment[] {
  const raw = localStorage.getItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalComments(ticketId: string, comments: TicketComment[]): void {
  localStorage.setItem(`${LOCAL_COMMENTS_KEY}_${ticketId}`, JSON.stringify(comments));
}

export function computeAccumulatedClientWaitMs(
  ticket: Parameters<typeof getTicketWaitingFor>[0] &
    Pick<Ticket, 'clientWaitTimeMs' | 'clientEnteredAt' | 'lastActivityAt' | 'createdAt'>,
  nowIso: string
): number {
  let accumulatedClientWait = ticket.clientWaitTimeMs || 0;
  if (getTicketWaitingFor(ticket) === 'user') {
    const entered = new Date(
      ticket.clientEnteredAt || ticket.lastActivityAt || ticket.createdAt
    ).getTime();
    const nowTime = new Date(nowIso).getTime();
    if (Number.isFinite(entered) && nowTime > entered) {
      accumulatedClientWait += nowTime - entered;
    }
  }
  return accumulatedClientWait;
}
