import { Ticket, TicketComment, TicketPriority } from '../types/ticket';
import { getTicketWaitingFor, getWaitingForAfterComment } from './ticketFlow';

export interface SlaTarget {
  hours: number;
  label: string;
}

// Objetivos SLA estándar según prioridad (en horas)
export const SLA_TARGETS: Record<TicketPriority, {
  taken: SlaTarget;       // Tiempo hasta tomar el caso
  firstSolution: SlaTarget; // Tiempo hasta primera solución propuesta
  finalSolution: SlaTarget; // Tiempo hasta solución definitiva
}> = {
  urgent: {
    taken: { hours: 2, label: '2h' },
    firstSolution: { hours: 8, label: '8h' },
    finalSolution: { hours: 24, label: '24h (1d)' },
  },
  high: {
    taken: { hours: 4, label: '4h' },
    firstSolution: { hours: 24, label: '24h (1d)' },
    finalSolution: { hours: 72, label: '72h (3d)' },
  },
  normal: {
    taken: { hours: 8, label: '8h' },
    firstSolution: { hours: 48, label: '48h (2d)' },
    finalSolution: { hours: 120, label: '120h (5d)' },
  },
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

/**
 * Calcula el estado de los 3 SLAs para un ticket dado:
 * 1. Tomar el caso (takenAt vs createdAt)
 * 2. Primera solución (firstResolvedAt vs createdAt)
 * 3. Solución final (finalResolvedAt vs createdAt)
 */
export interface TicketSlaCalculation {
  taken: SlaMetricResult;
  firstSolution: SlaMetricResult;
  finalSolution: SlaMetricResult;
  hasBreachedSla: boolean;
  ownershipSegments: TicketOwnershipSegment[];
  rawTotalElapsedMs: number;
  rawTotalFormatted: string;
  clientWaitMs: number;
  clientWaitFormatted: string;
  netDevElapsedMs: number;
  netDevFormatted: string;
  clientWaitPercentage: number;
}

export interface TicketOwnershipSegment {
  owner: 'user' | 'dev';
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

const parseTimestamp = (value?: string): number | undefined => {
  if (!value) return undefined;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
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
    return [{
      timestamp,
      owner: getWaitingForAfterComment(comment.authorRole, comment.statusChange?.to),
      index
    }];
  });

  const lastActivityTime = parseTimestamp(ticket.lastActivityAt || ticket.updatedAt);
  if (lastActivityTime !== undefined && lastActivityTime >= startTime && lastActivityTime <= endTime) {
    const latestCommentTime = events.reduce((latest, event) => Math.max(latest, event.timestamp), startTime);
    const latestSameTimeEvent = events
      .filter(event => event.timestamp === lastActivityTime)
      .sort((a, b) => b.index - a.index)[0];
    const currentOwner = ticket.waitingFor || getTicketWaitingFor(ticket);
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

  events.sort((a, b) => a.timestamp - b.timestamp || a.index - b.index);

  const segments: TicketOwnershipSegment[] = [];
  let cursor = startTime;
  let owner: TicketOwnershipSegment['owner'] = 'dev';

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

  // 1. Métrica: Tomar el caso
  // Se considera tomado si tiene takenAt explícito, o si ya pasó de "abierto"
  const isTaken = Boolean(ticket.takenAt || ticket.status !== 'abierto');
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
    title: 'Tomar el caso',
    targetLabel: `< ${targets.taken.label}`,
    targetHours: targets.taken.hours,
    elapsedMs: takenElapsedMs,
    elapsedFormatted: formatDuration(takenElapsedMs),
    isCompleted: isTaken,
    completedAt: ticket.takenAt,
    isBreached: takenBreached,
    status: takenStatus,
  };

  // 2. Métrica: Primera Solución
  // Se considera primera solución si pasó a pendiente_despliegue, validar_usuario, resuelto o cerrado
  const hasFirstSolution = Boolean(
    ticket.firstResolvedAt || 
    ticket.status === 'pendiente_despliegue' ||
    ticket.status === 'validar_usuario' || 
    ticket.status === 'resuelto' || 
    ticket.status === 'cerrado'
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
    title: 'Primera solución',
    targetLabel: `< ${targets.firstSolution.label}`,
    targetHours: targets.firstSolution.hours,
    elapsedMs: firstSolutionElapsedMs,
    elapsedFormatted: formatDuration(firstSolutionElapsedMs),
    isCompleted: hasFirstSolution,
    completedAt: ticket.firstResolvedAt,
    isBreached: firstSolutionBreached,
    status: firstSolutionStatus,
  };

  // 3. Métrica: Solución Final
  const hasFinalSolution = ticket.status === 'resuelto' || ticket.status === 'cerrado';
  const finalSolutionTime = parseTimestamp(ticket.finalResolvedAt)
    ?? (hasFinalSolution ? parseTimestamp(ticket.updatedAt || ticket.createdAt) ?? null : null);

  const rawFinalElapsedMs = hasFinalSolution && finalSolutionTime 
    ? Math.max(0, finalSolutionTime - createdTime) 
    : Math.max(0, now - createdTime);

  const endTime = createdTime + rawFinalElapsedMs;
  const ownershipSegments = getOwnershipSegments(ticket, comments, createdTime, endTime);
  const clientWaitMs = ownershipSegments.reduce(
    (total, segment) => total + (segment.owner === 'user' ? segment.durationMs : 0),
    0
  );
  const netFinalElapsedMs = ownershipSegments.reduce(
    (total, segment) => total + (segment.owner === 'dev' ? segment.durationMs : 0),
    0
  );

  const finalSolutionTargetMs = targets.finalSolution.hours * 60 * 60 * 1000;
  const finalSolutionBreached = netFinalElapsedMs > finalSolutionTargetMs;

  let finalSolutionStatus: SlaMetricResult['status'] = 'in_progress';
  if (hasFinalSolution) {
    finalSolutionStatus = finalSolutionBreached ? 'breached' : 'met';
  } else {
    finalSolutionStatus = finalSolutionBreached ? 'breached' : (netFinalElapsedMs > finalSolutionTargetMs * 0.75 ? 'warning' : 'in_progress');
  }

  const finalSolutionResult: SlaMetricResult = {
    title: 'Solución final (Dev)',
    targetLabel: `< ${targets.finalSolution.label}`,
    targetHours: targets.finalSolution.hours,
    elapsedMs: netFinalElapsedMs,
    elapsedFormatted: formatDuration(netFinalElapsedMs),
    isCompleted: hasFinalSolution,
    completedAt: ticket.finalResolvedAt,
    isBreached: finalSolutionBreached,
    status: finalSolutionStatus,
  };

  const hasBreachedSla = takenResult.isBreached || firstSolutionResult.isBreached || finalSolutionResult.isBreached;

  // Porcentaje del tiempo total consumido por el cliente
  const clientWaitPercentage = rawFinalElapsedMs > 0
    ? Math.min(100, Math.round((clientWaitMs / rawFinalElapsedMs) * 100))
    : 0;

  return {
    taken: takenResult,
    firstSolution: firstSolutionResult,
    finalSolution: finalSolutionResult,
    hasBreachedSla,
    ownershipSegments,
    // Desglose de tiempos para visualización
    rawTotalElapsedMs: rawFinalElapsedMs,
    rawTotalFormatted: formatDuration(rawFinalElapsedMs),
    clientWaitMs,
    clientWaitFormatted: formatDuration(clientWaitMs),
    netDevElapsedMs: netFinalElapsedMs,
    netDevFormatted: formatDuration(netFinalElapsedMs),
    clientWaitPercentage
  };
};
