import { Ticket, TicketStatus } from '../types/ticket';

export type TicketWaitingFor = 'user' | 'dev';

type TicketFlowData = Pick<
  Ticket,
  'waitingFor' | 'status' | 'lastActorRole' | 'lastActorEmail' | 'lastActorName' | 'authorEmail' | 'authorId'
>;

export function getTicketWaitingFor(ticket: TicketFlowData): TicketWaitingFor {
  if (ticket.waitingFor === 'user' || ticket.waitingFor === 'dev') {
    return ticket.waitingFor;
  }

  if (ticket.status === 'pendiente_despliegue') return 'dev';
  if (ticket.lastActorRole === 'user') return 'dev';

  const actorEmail = (ticket.lastActorEmail || '').toLowerCase().trim();
  const actorName = (ticket.lastActorName || '').toLowerCase().trim();
  const authorEmail = (ticket.authorEmail || '').toLowerCase().trim();
  const devEmail = 'brain@npr.cl';

  if (actorEmail === devEmail) return 'user';
  if (
    actorEmail === 'bladerunner@npr.cl' ||
    actorEmail === 'boss@npr.cl' ||
    actorName.includes('ivan') ||
    actorName.includes('iván') ||
    actorName.includes('julio')
  ) {
    return 'dev';
  }
  if (actorEmail && authorEmail && actorEmail === authorEmail && authorEmail !== devEmail) {
    return 'dev';
  }
  if (ticket.lastActorRole === 'dev') return 'user';
  if (ticket.status === 'validar_usuario' || ticket.status === 'requiere_info') return 'user';
  if (!ticket.lastActorRole && ticket.authorId) {
    return authorEmail === devEmail ? 'user' : 'dev';
  }

  return 'dev';
}

export function getWaitingForAfterStatusChange(
  ticket: TicketFlowData,
  newStatus: TicketStatus
): TicketWaitingFor {
  if (newStatus === 'requiere_info' || newStatus === 'validar_usuario') return 'user';
  if (newStatus === 'pendiente_despliegue') return 'dev';
  return getTicketWaitingFor(ticket);
}

export function getWaitingForAfterComment(
  authorRole: 'user' | 'dev',
  newStatus?: TicketStatus
): TicketWaitingFor {
  if (newStatus === 'requiere_info' || newStatus === 'validar_usuario') return 'user';
  if (newStatus === 'pendiente_despliegue') return 'dev';
  return authorRole === 'dev' ? 'user' : 'dev';
}
