import { Ticket, TicketCategory, TicketStatus, WaitingForRole } from '../types/ticket';
import { Role } from '../types/user';

export type TicketWaitingFor = WaitingForRole;

type TicketFlowData = Pick<
  Ticket,
  | 'waitingFor'
  | 'status'
  | 'category'
  | 'initialTarget'
  | 'lastActorRole'
  | 'activeClarification'
>;

export function getInitialWaitingFor(
  category: TicketCategory,
  initialTarget?: 'owner' | 'tech'
): 'owner' | 'tech' {
  if (category === 'provisions') return 'owner';
  return initialTarget === 'tech' ? 'tech' : 'owner';
}

export function getTicketWaitingFor(ticket: TicketFlowData): TicketWaitingFor {
  if (ticket.status === 'closed' || ticket.status === 'rejected') {
    return 'none';
  }

  if (
    ticket.waitingFor === 'captain' ||
    ticket.waitingFor === 'owner' ||
    ticket.waitingFor === 'tech' ||
    ticket.waitingFor === 'none'
  ) {
    return ticket.waitingFor;
  }

  switch (ticket.status) {
    case 'submitted':
      return getInitialWaitingFor(ticket.category, ticket.initialTarget);
    case 'needs_info':
      return ticket.activeClarification?.targetRole || 'captain';
    case 'tech_review':
      return 'tech';
    case 'quote_approval':
      return 'owner';
    case 'in_execution':
      return ticket.category === 'provisions' ? 'owner' : 'tech';
    case 'captain_validation':
      return 'captain';
    default:
      return 'owner';
  }
}

export function getWaitingForAfterStatusChange(
  ticket: Pick<Ticket, 'category' | 'initialTarget' | 'activeClarification'>,
  newStatus: TicketStatus,
  targetRole?: 'captain' | 'owner' | 'tech'
): TicketWaitingFor {
  switch (newStatus) {
    case 'closed':
    case 'rejected':
      return 'none';
    case 'submitted':
      return getInitialWaitingFor(ticket.category, ticket.initialTarget);
    case 'needs_info':
      return targetRole || ticket.activeClarification?.targetRole || 'captain';
    case 'tech_review':
      return 'tech';
    case 'quote_approval':
      return 'owner';
    case 'in_execution':
      return ticket.category === 'provisions' ? 'owner' : 'tech';
    case 'captain_validation':
      return 'captain';
    default:
      return 'owner';
  }
}

export function getWaitingForAfterComment(
  authorRole: Role,
  newStatus?: TicketStatus,
  category: TicketCategory = 'maintenance',
  targetRole?: 'captain' | 'owner' | 'tech'
): TicketWaitingFor {
  if (newStatus) {
    return getWaitingForAfterStatusChange({ category }, newStatus, targetRole);
  }
  if (targetRole) return targetRole;
  if (authorRole === 'captain') {
    return category === 'provisions' ? 'owner' : 'tech';
  }
  if (authorRole === 'tech') {
    return 'captain';
  }
  if (authorRole === 'owner') {
    return category === 'provisions' ? 'captain' : 'tech';
  }
  return 'owner';
}

export function getWaitingForLabel(waitingFor: TicketWaitingFor, vesselName?: string): string {
  switch (waitingFor) {
    case 'captain':
      return vesselName ? `Captain (${vesselName})` : 'Captain';
    case 'owner':
      return 'Owner';
    case 'tech':
      return 'Tech Dept';
    case 'none':
      return 'Completed';
    default:
      return 'Owner';
  }
}
