import { Ticket, TicketComment, TicketPriority } from '../types/ticket';
import { getInitialWaitingFor, getTicketWaitingFor, getWaitingForAfterComment, TicketWaitingFor } from './ticketFlow';

export interface SlaTarget {
  hours: number;
  label: string;
}

export const SLA_TARGETS: Record<TicketPriority, {
  taken: SlaTarget;
  firstSolution: SlaTarget;
  finalSolution: SlaTarget;
}> = {
  urgent: {
    taken: { hours: 2, label: '2h' },
    firstSolution: { hours: 8, label: '8h' },
    finalSolution: { hours: 24, label: '24h (1d)' }
  },
  high: {
    taken: { hours: 4, label: '4h' },
    firstSolution: { hours: 24, label: '24h (1d)' },
    finalSolution: { hours: 72, label: '72h (3d)' }
  },
  normal: {
    taken: { hours: 8, label: '8h' },
    firstSolution: { hours: 48, label: '48h (2d)' },
    finalSolution: { hours: 120, label: '120h (5d)' }
  }
};

export interface SlaMetricResult {
  title: string;
  targetLabel: string;
  targetHours: number;
  elapsedMs: number;
  elapsedFormatted: string;
  isCompleted: boolean;
  completedAt?: string;
  isBreached: boolean;
  status: 'met' | 'warning' | 'breached' | 'in_progress';
}

export const formatDuration = (ms: number): string => {
  if (ms <= 0) return '0m';
  const totalMinutes = Math.floor(ms / (1000 * 60));
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours}h`;
  return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
};

export interface TicketOwnershipSegment {
  owner: 'captain' | 'owner' | 'tech';
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export interface TicketSlaCalculation {
  taken: SlaMetricResult;
  firstSolution: SlaMetricResult;
  finalSolution: SlaMetricResult;
  hasBreachedSla: boolean;
  ownershipSegments: TicketOwnershipSegment[];
  rawTotalElapsedMs: number;
  rawTotalFormatted: string;
  captainWaitMs: number;
  captainWaitFormatted: string;
  ownerWaitMs: number;
  ownerWaitFormatted: string;
  techWaitMs: number;
  techWaitFormatted: string;
  // Aliases for compatibility
  clientWaitMs: number;
  clientWaitFormatted: string;
  netDevElapsedMs: number;
  netDevFormatted: string;
  clientWaitPercentage: number;
}

const parseTimestamp = (value?: string): number | undefined => {
  if (!value) return undefined;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const toSegmentOwner = (w: TicketWaitingFor): TicketOwnershipSegment['owner'] => {
  if (w === 'captain' || w === 'owner' || w === 'tech') return w;
  return 'owner';
};

const getOwnershipSegments = (
  ticket: Ticket,
  comments: TicketComment[],
  startTime: number,
  endTime: number
): TicketOwnershipSegment[] => {
  const events = comments.flatMap((comment, index) => {
    const timestamp = parseTimestamp(comment.createdAt);
    if (timestamp === undefined || timestamp < startTime || timestamp > endTime) return [];
    const nextWaiting = getWaitingForAfterComment(
      comment.authorRole,
      comment.statusChange?.to,
      ticket.category
    );
    if (nextWaiting === 'none') return [];
    return [{
      timestamp,
      owner: toSegmentOwner(nextWaiting),
      index
    }];
  });

  const lastActivityTime = parseTimestamp(ticket.lastActivityAt || ticket.updatedAt);
  if (lastActivityTime !== undefined && lastActivityTime >= startTime && lastActivityTime <= endTime) {
    const latestCommentTime = events.reduce((latest, event) => Math.max(latest, event.timestamp), startTime);
    const latestSameTimeEvent = events
      .filter((event) => event.timestamp === lastActivityTime)
      .sort((a, b) => b.index - a.index)[0];
    const currentWaiting = getTicketWaitingFor(ticket);
    if (currentWaiting !== 'none') {
      const currentOwner = toSegmentOwner(currentWaiting);
      if (
        lastActivityTime > latestCommentTime ||
        (
          lastActivityTime === latestCommentTime &&
          (ticket.lastActivityType === 'status_change' || latestSameTimeEvent?.owner !== currentOwner)
        )
      ) {
        events.push({
          timestamp: lastActivityTime,
          owner: currentOwner,
          index: comments.length
        });
      }
    }
  }

  events.sort((a, b) => a.timestamp - b.timestamp || a.index - b.index);

  const segments: TicketOwnershipSegment[] = [];
  let cursor = startTime;
  let owner: TicketOwnershipSegment['owner'] = getInitialWaitingFor(ticket.category, ticket.initialTarget);

  const appendSegment = (nextCursor: number) => {
    if (nextCursor <= cursor) return;
    const previous = segments[segments.length - 1];
    if (previous?.owner === owner) {
      previous.endedAt = new Date(nextCursor).toISOString();
      previous.durationMs += nextCursor - cursor;
    } else {
      segments.push({
        owner,
        startedAt: new Date(cursor).toISOString(),
        endedAt: new Date(nextCursor).toISOString(),
        durationMs: nextCursor - cursor
      });
    }
    cursor = nextCursor;
  };

  for (const event of events) {
    appendSegment(event.timestamp);
    owner = event.owner;
  }
  appendSegment(endTime);

  return segments;
};

export const calculateTicketSla = (
  ticket: Ticket,
  comments: TicketComment[] = []
): TicketSlaCalculation => {
  const now = Date.now();
  const createdTime = parseTimestamp(ticket.createdAt) ?? now;
  const targets = SLA_TARGETS[ticket.priority] || SLA_TARGETS.normal;

  // 1. Initial Response / Triage
  const isTaken = Boolean(ticket.takenAt || ticket.status !== 'submitted');
  const takenTime = parseTimestamp(ticket.takenAt)
    ?? (isTaken ? parseTimestamp(ticket.updatedAt || ticket.createdAt) ?? null : null);

  const takenElapsedMs = isTaken && takenTime ? Math.max(0, takenTime - createdTime) : Math.max(0, now - createdTime);
  const takenTargetMs = targets.taken.hours * 60 * 60 * 1000;
  const takenBreached = takenElapsedMs > takenTargetMs;

  let takenStatus: SlaMetricResult['status'] = 'in_progress';
  if (isTaken) {
    takenStatus = takenBreached ? 'breached' : 'met';
  } else {
    takenStatus = takenBreached ? 'breached' : (takenElapsedMs > takenTargetMs * 0.75 ? 'warning' : 'in_progress');
  }

  const takenResult: SlaMetricResult = {
    title: 'Initial Triage',
    targetLabel: `< ${targets.taken.label}`,
    targetHours: targets.taken.hours,
    elapsedMs: takenElapsedMs,
    elapsedFormatted: formatDuration(takenElapsedMs),
    isCompleted: isTaken,
    completedAt: ticket.takenAt,
    isBreached: takenBreached,
    status: takenStatus
  };

  // 2. Quote / Action Plan
  const hasFirstSolution = Boolean(
    ticket.firstResolvedAt ||
    ticket.status === 'quote_approval' ||
    ticket.status === 'in_execution' ||
    ticket.status === 'captain_validation' ||
    ticket.status === 'closed'
  );
  const firstSolutionTime = parseTimestamp(ticket.firstResolvedAt)
    ?? (hasFirstSolution ? parseTimestamp(ticket.updatedAt || ticket.createdAt) ?? null : null);

  const firstSolutionElapsedMs = hasFirstSolution && firstSolutionTime
    ? Math.max(0, firstSolutionTime - createdTime)
    : Math.max(0, now - createdTime);
  const firstSolutionTargetMs = targets.firstSolution.hours * 60 * 60 * 1000;
  const firstSolutionBreached = firstSolutionElapsedMs > firstSolutionTargetMs;

  let firstSolutionStatus: SlaMetricResult['status'] = 'in_progress';
  if (hasFirstSolution) {
    firstSolutionStatus = firstSolutionBreached ? 'breached' : 'met';
  } else {
    firstSolutionStatus = firstSolutionBreached ? 'breached' : (firstSolutionElapsedMs > firstSolutionTargetMs * 0.75 ? 'warning' : 'in_progress');
  }

  const firstSolutionResult: SlaMetricResult = {
    title: 'Quote / Execution',
    targetLabel: `< ${targets.firstSolution.label}`,
    targetHours: targets.firstSolution.hours,
    elapsedMs: firstSolutionElapsedMs,
    elapsedFormatted: formatDuration(firstSolutionElapsedMs),
    isCompleted: hasFirstSolution,
    completedAt: ticket.firstResolvedAt,
    isBreached: firstSolutionBreached,
    status: firstSolutionStatus
  };

  // 3. Final Resolution / Sign-off
  const hasFinalSolution = ticket.status === 'closed' || ticket.status === 'rejected';
  const finalSolutionTime = parseTimestamp(ticket.finalResolvedAt)
    ?? (hasFinalSolution ? parseTimestamp(ticket.updatedAt || ticket.createdAt) ?? null : null);

  const rawFinalElapsedMs = hasFinalSolution && finalSolutionTime
    ? Math.max(0, finalSolutionTime - createdTime)
    : Math.max(0, now - createdTime);

  const endTime = createdTime + rawFinalElapsedMs;
  const ownershipSegments = getOwnershipSegments(ticket, comments, createdTime, endTime);

  const captainWaitMs = ownershipSegments.reduce(
    (total, segment) => total + (segment.owner === 'captain' ? segment.durationMs : 0),
    0
  );
  const ownerWaitMs = ownershipSegments.reduce(
    (total, segment) => total + (segment.owner === 'owner' ? segment.durationMs : 0),
    0
  );
  const techWaitMs = ownershipSegments.reduce(
    (total, segment) => total + (segment.owner === 'tech' ? segment.durationMs : 0),
    0
  );

  const netFinalElapsedMs = techWaitMs + ownerWaitMs;
  const finalSolutionTargetMs = targets.finalSolution.hours * 60 * 60 * 1000;
  const finalSolutionBreached = netFinalElapsedMs > finalSolutionTargetMs;

  let finalSolutionStatus: SlaMetricResult['status'] = 'in_progress';
  if (hasFinalSolution) {
    finalSolutionStatus = finalSolutionBreached ? 'breached' : 'met';
  } else {
    finalSolutionStatus = finalSolutionBreached ? 'breached' : (netFinalElapsedMs > finalSolutionTargetMs * 0.75 ? 'warning' : 'in_progress');
  }

  const finalSolutionResult: SlaMetricResult = {
    title: 'Final Closure (Owner + Tech)',
    targetLabel: `< ${targets.finalSolution.label}`,
    targetHours: targets.finalSolution.hours,
    elapsedMs: netFinalElapsedMs,
    elapsedFormatted: formatDuration(netFinalElapsedMs),
    isCompleted: hasFinalSolution,
    completedAt: ticket.finalResolvedAt,
    isBreached: finalSolutionBreached,
    status: finalSolutionStatus
  };

  const hasBreachedSla = takenResult.isBreached || firstSolutionResult.isBreached || finalSolutionResult.isBreached;
  const clientWaitPercentage = rawFinalElapsedMs > 0
    ? Math.min(100, Math.round((captainWaitMs / rawFinalElapsedMs) * 100))
    : 0;

  return {
    taken: takenResult,
    firstSolution: firstSolutionResult,
    finalSolution: finalSolutionResult,
    hasBreachedSla,
    ownershipSegments,
    rawTotalElapsedMs: rawFinalElapsedMs,
    rawTotalFormatted: formatDuration(rawFinalElapsedMs),
    captainWaitMs,
    captainWaitFormatted: formatDuration(captainWaitMs),
    ownerWaitMs,
    ownerWaitFormatted: formatDuration(ownerWaitMs),
    techWaitMs,
    techWaitFormatted: formatDuration(techWaitMs),
    clientWaitMs: captainWaitMs,
    clientWaitFormatted: formatDuration(captainWaitMs),
    netDevElapsedMs: netFinalElapsedMs,
    netDevFormatted: formatDuration(netFinalElapsedMs),
    clientWaitPercentage
  };
};
