import { InReviewSegment, Ticket, TicketComment } from '../types/ticket';
import { TimeSession } from '../types/timeSession';

export const MAX_HISTORICAL_SEGMENT_MS = 3 * 60 * 60 * 1000; // 3 horas
export const MAX_DAILY_NORMALIZED_MS = 10 * 60 * 60 * 1000; // 10 horas máx. por día
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export interface ResolvedTimeInterval {
  startMs: number;
  endMs: number;
  isOpen: boolean;
  capped?: boolean;
}

const parseMs = (iso?: string): number | undefined => {
  if (!iso) return undefined;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : undefined;
};

/**
 * Resuelve los intervalos reales en `en_revision` para un ticket.
 * Si hay un tramo abierto y el ticket sigue en `en_revision` (y no está pausado),
 * suma hasta `nowMs`.
 */
export function getTicketInReviewIntervals(
  ticket: Ticket,
  nowMs: number = Date.now()
): ResolvedTimeInterval[] {
  const segments = ticket.inReviewSegments;
  if (segments && segments.length > 0) {
    const result: ResolvedTimeInterval[] = [];
    for (const seg of segments) {
      const startMs = parseMs(seg.startedAt);
      if (startMs === undefined) continue;

      if (seg.endedAt) {
        const endMs = parseMs(seg.endedAt);
        if (endMs !== undefined && endMs > startMs) {
          result.push({ startMs, endMs, isOpen: false, capped: seg.capped });
        }
      } else if (ticket.status === 'en_revision' && !ticket.inReviewPaused) {
        const endMs = Math.min(Math.max(startMs, nowMs), startMs + MAX_HISTORICAL_SEGMENT_MS);
        if (endMs > startMs) {
          result.push({ startMs, endMs, isOpen: true, capped: nowMs - startMs > MAX_HISTORICAL_SEGMENT_MS });
        }
      }
    }
    return result;
  }

  // Fallback para tickets actualmente en revisión que aún no tienen inReviewSegments
  if (ticket.status === 'en_revision' && !ticket.inReviewPaused) {
    const startMs = parseMs(ticket.takenAt || ticket.lastActivityAt || ticket.updatedAt || ticket.createdAt);
    if (startMs !== undefined && nowMs > startMs) {
      const endMs = Math.min(nowMs, startMs + MAX_HISTORICAL_SEGMENT_MS);
      return [{ startMs, endMs, isOpen: true, capped: nowMs - startMs > MAX_HISTORICAL_SEGMENT_MS }];
    }
  }

  return [];
}

/**
 * Resuelve el intervalo de una sesión de tiempo externa (timer o manual).
 * Los timers abiertos se limitan a MAX_HISTORICAL_SEGMENT_MS (3h) para evitar desbordes si se olvidan abiertos.
 */
export function getTimeSessionIntervals(
  session: TimeSession,
  nowMs: number = Date.now()
): ResolvedTimeInterval[] {
  const startMs = parseMs(session.startedAt);
  if (startMs === undefined) return [];

  if (session.endedAt) {
    const endMs = parseMs(session.endedAt);
    if (endMs !== undefined && endMs > startMs) {
      return [{ startMs, endMs, isOpen: false }];
    }
    return [];
  }

  const endMs = Math.min(Math.max(startMs, nowMs), startMs + MAX_HISTORICAL_SEGMENT_MS);
  if (endMs > startMs) {
    return [{ startMs, endMs, isOpen: true, capped: nowMs - startMs > MAX_HISTORICAL_SEGMENT_MS }];
  }
  return [];
}

/**
 * Formatea milisegundos como reloj HH:MM:SS para contadores en vivo.
 */
export function formatElapsedClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Devuelve el total de milisegundos en `en_revision` para un ticket.
 */
export function getTicketInReviewDurationMs(ticket: Ticket, nowMs: number = Date.now()): number {
  return getTicketInReviewIntervals(ticket, nowMs).reduce(
    (sum, iv) => sum + Math.max(0, iv.endMs - iv.startMs),
    0
  );
}

/**
 * Calcula la suma de tramos cerrados en ms para persistir `inReviewTotalMs`.
 */
export function sumClosedSegmentsMs(segments: InReviewSegment[]): number {
  let total = 0;
  for (const seg of segments) {
    if (!seg.endedAt) continue;
    const s = parseMs(seg.startedAt);
    const e = parseMs(seg.endedAt);
    if (s !== undefined && e !== undefined && e > s) {
      total += e - s;
    }
  }
  return total;
}

/**
 * Reconstruye los tramos históricos de `en_revision` a partir de los comentarios `statusChange`.
 * Cualquier período histórico cerrado que supere `maxSegmentMs` (4h por defecto) se corta a `maxSegmentMs`.
 */
export function reconstructInReviewSegmentsFromComments(
  ticket: Ticket,
  comments: TicketComment[],
  maxSegmentMs: number = MAX_HISTORICAL_SEGMENT_MS
): { segments: InReviewSegment[]; cappedCount: number } {
  const statusEvents = comments
    .filter((c) => Boolean(c.statusChange && c.createdAt))
    .map((c, idx) => ({
      ts: parseMs(c.createdAt) ?? 0,
      from: c.statusChange!.from,
      to: c.statusChange!.to,
      idx
    }))
    .filter((ev) => ev.ts > 0)
    .sort((a, b) => a.ts - b.ts || a.idx - b.idx);

  const segments: InReviewSegment[] = [];
  let cappedCount = 0;
  let openStartMs: number | null = null;

  // Si el primer cambio registrado sale de en_revision, asumimos que empezó al crearse el ticket
  if (statusEvents.length > 0 && statusEvents[0].from === 'en_revision') {
    openStartMs = parseMs(ticket.createdAt) ?? statusEvents[0].ts;
  }

  for (const ev of statusEvents) {
    if (ev.to === 'en_revision') {
      if (openStartMs === null) {
        openStartMs = ev.ts;
      }
    } else if (openStartMs !== null) {
      const rawDuration = Math.max(0, ev.ts - openStartMs);
      const isCapped = rawDuration > maxSegmentMs;
      if (isCapped) cappedCount += 1;
      const endedMs = isCapped ? openStartMs + maxSegmentMs : ev.ts;
      if (endedMs > openStartMs) {
        segments.push({
          startedAt: new Date(openStartMs).toISOString(),
          endedAt: new Date(endedMs).toISOString(),
          ...(isCapped ? { capped: true } : {}),
          source: 'backfill'
        });
      }
      openStartMs = null;
    }
  }

  // Si terminó abierto y el ticket sigue en en_revision
  if (openStartMs !== null) {
    if (ticket.status === 'en_revision' && !ticket.inReviewPaused) {
      segments.push({
        startedAt: new Date(openStartMs).toISOString(),
        source: 'backfill'
      });
    } else {
      const fallbackEnd = parseMs(ticket.lastActivityAt || ticket.updatedAt) ?? openStartMs;
      const rawDuration = Math.max(0, fallbackEnd - openStartMs);
      const isCapped = rawDuration > maxSegmentMs;
      if (isCapped) cappedCount += 1;
      const endedMs = isCapped ? openStartMs + maxSegmentMs : fallbackEnd;
      if (endedMs > openStartMs) {
        segments.push({
          startedAt: new Date(openStartMs).toISOString(),
          endedAt: new Date(endedMs).toISOString(),
          ...(isCapped ? { capped: true } : {}),
          source: 'backfill'
        });
      }
    }
  } else if (statusEvents.length === 0 && ticket.status === 'en_revision' && !ticket.inReviewPaused) {
    const startMs = parseMs(ticket.takenAt || ticket.updatedAt || ticket.createdAt);
    if (startMs !== undefined) {
      segments.push({
        startedAt: new Date(startMs).toISOString(),
        source: 'backfill'
      });
    }
  }

  return { segments, cappedCount };
}

/**
 * Une intervalos solapados [startMs, endMs] en intervalos disjuntos (tiempo real de reloj).
 * Evita que múltiples tickets abiertos en paralelo sumen más de 24h en un día.
 */
export function mergeOverlappingIntervals(
  intervals: Array<{ startMs: number; endMs: number }>
): ResolvedTimeInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals]
    .filter((iv) => iv.endMs > iv.startMs)
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  if (sorted.length === 0) return [];

  const merged: ResolvedTimeInterval[] = [
    { startMs: sorted[0].startMs, endMs: sorted[0].endMs, isOpen: false }
  ];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const last = merged[merged.length - 1];
    if (curr.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, curr.endMs);
    } else {
      merged.push({ startMs: curr.startMs, endMs: curr.endMs, isOpen: false });
    }
  }
  return merged;
}

/**
 * Reparte tiempo real de reloj entre series (proyectos/subsecciones) sin duplicar horas solapadas.
 * Primero une solapamientos dentro de la misma serie, y si varias series coinciden en el mismo
 * tramo horario [a, b], divide ese tramo equitativamente entre las series activas.
 */
export function distributeDisjointAcrossSeries(
  items: Array<{ seriesKey: string; intervals: ResolvedTimeInterval[] }>
): Array<{ seriesKey: string; startMs: number; endMs: number; weight: number }> {
  // 1. Unir solapamientos dentro de cada serie
  const bySeries = new Map<string, ResolvedTimeInterval[]>();
  for (const item of items) {
    const arr = bySeries.get(item.seriesKey) || [];
    arr.push(...item.intervals);
    bySeries.set(item.seriesKey, arr);
  }

  type Event = { time: number; seriesKey: string; delta: 1 | -1 };
  const events: Event[] = [];

  for (const [seriesKey, ivs] of bySeries.entries()) {
    const merged = mergeOverlappingIntervals(ivs);
    for (const iv of merged) {
      events.push({ time: iv.startMs, seriesKey, delta: 1 });
      events.push({ time: iv.endMs, seriesKey, delta: -1 });
    }
  }

  if (events.length === 0) return [];
  events.sort((a, b) => a.time - b.time);

  const active = new Set<string>();
  const slices: Array<{ seriesKey: string; startMs: number; endMs: number; weight: number }> = [];
  let cursor = events[0].time;
  let i = 0;

  while (i < events.length) {
    const t = events[i].time;
    if (t > cursor && active.size > 0) {
      const weight = 1 / active.size;
      for (const sKey of active) {
        slices.push({ seriesKey: sKey, startMs: cursor, endMs: t, weight });
      }
    }
    while (i < events.length && events[i].time === t) {
      if (events[i].delta === 1) active.add(events[i].seriesKey);
      else active.delete(events[i].seriesKey);
      i++;
    }
    cursor = t;
  }

  return slices;
}

/**
 * Recorta un intervalo a un rango [rangeStartMs, rangeEndMs].
 */
export function clipInterval(
  iv: ResolvedTimeInterval,
  rangeStartMs: number,
  rangeEndMs: number
): ResolvedTimeInterval | null {
  const startMs = Math.max(iv.startMs, rangeStartMs);
  const endMs = Math.min(iv.endMs, rangeEndMs);
  if (endMs <= startMs) return null;
  return { ...iv, startMs, endMs };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function toLocalMonthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

/**
 * Devuelve la clave del lunes de la semana local (YYYY-MM-DD) para agrupar por semanas.
 */
export function toLocalWeekKey(ms: number): string {
  const d = new Date(ms);
  const day = d.getDay(); // 0=Dom..6=Sab
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday);
  return `${monday.getFullYear()}-${pad2(monday.getMonth() + 1)}-${pad2(monday.getDate())}`;
}

export type TimeGranularity = 'day' | 'week' | 'month';

/**
 * Reparte un intervalo [startMs, endMs] en buckets exactos de día, semana o mes.
 */
export function splitIntervalIntoBuckets(
  startMs: number,
  endMs: number,
  granularity: TimeGranularity
): Array<{ key: string; ms: number }> {
  if (endMs <= startMs) return [];
  const buckets: Array<{ key: string; ms: number }> = [];
  let cursor = startMs;

  while (cursor < endMs) {
    const d = new Date(cursor);
    let nextBoundary: number;
    let key: string;

    if (granularity === 'day') {
      key = toLocalDateKey(cursor);
      nextBoundary = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    } else if (granularity === 'week') {
      key = toLocalWeekKey(cursor);
      const day = d.getDay();
      const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
      nextBoundary = new Date(d.getFullYear(), d.getMonth(), d.getDate() + daysUntilNextMonday).getTime();
    } else {
      key = toLocalMonthKey(cursor);
      nextBoundary = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    }

    const sliceEnd = Math.min(endMs, nextBoundary);
    if (sliceEnd > cursor) {
      buckets.push({ key, ms: sliceEnd - cursor });
    }
    cursor = sliceEnd;
  }

  return buckets;
}

export interface DailyNormalizationInfo {
  rawMs: number;
  capMs: number;
  scale: number;
}

/**
 * Calcula el factor de normalización por día (YYYY-MM-DD):
 * Tope diario = min(10h, lapso entre primera y última actividad del día - 2h).
 * En días cortos (<= 3h de lapso) no recorta por debajo de 3h para no anular jornadas breves.
 */
export function computeDailyNormalizationMap(
  intervals: ResolvedTimeInterval[]
): Record<string, DailyNormalizationInfo> {
  const byDay = new Map<string, { rawMs: number; minStart: number; maxEnd: number }>();

  for (const iv of intervals) {
    let cursor = iv.startMs;
    while (cursor < iv.endMs) {
      const d = new Date(cursor);
      const dayKey = toLocalDateKey(cursor);
      const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const sliceEnd = Math.min(iv.endMs, nextMidnight);

      const entry = byDay.get(dayKey);
      if (!entry) {
        byDay.set(dayKey, {
          rawMs: sliceEnd - cursor,
          minStart: cursor,
          maxEnd: sliceEnd
        });
      } else {
        entry.rawMs += sliceEnd - cursor;
        entry.minStart = Math.min(entry.minStart, cursor);
        entry.maxEnd = Math.max(entry.maxEnd, sliceEnd);
      }
      cursor = sliceEnd;
    }
  }

  const result: Record<string, DailyNormalizationInfo> = {};
  for (const [dayKey, info] of byDay.entries()) {
    const spanMs = Math.max(0, info.maxEnd - info.minStart);
    const spanCapMs =
      spanMs > THREE_HOURS_MS
        ? Math.max(THREE_HOURS_MS, spanMs - TWO_HOURS_MS)
        : spanMs;
    const capMs = Math.min(MAX_DAILY_NORMALIZED_MS, spanCapMs);
    const scale = info.rawMs > capMs && info.rawMs > 0 ? capMs / info.rawMs : 1;
    result[dayKey] = { rawMs: info.rawMs, capMs, scale };
  }

  return result;
}

/**
 * Construye la matriz Punch Card (7 días [Lun..Dom] x 24 horas [0..23]) en milisegundos,
 * aplicando opcionalmente la escala de normalización diaria.
 */
export function buildPunchCardMatrix(
  intervals: ResolvedTimeInterval[],
  dailyNorm?: Record<string, DailyNormalizationInfo>
): number[][] {
  // Fila 0 = Lunes ... Fila 6 = Domingo
  const matrix: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));

  for (const iv of intervals) {
    let cursor = iv.startMs;
    while (cursor < iv.endMs) {
      const d = new Date(cursor);
      const nextHour = new Date(
        d.getFullYear(),
        d.getMonth(),
        d.getDate(),
        d.getHours() + 1,
        0,
        0,
        0
      ).getTime();
      const sliceEnd = Math.min(iv.endMs, nextHour);
      const dayKey = toLocalDateKey(cursor);
      const scale = dailyNorm?.[dayKey]?.scale ?? 1;
      const jsDay = d.getDay(); // 0=Dom..6=Sab
      const rowIdx = jsDay === 0 ? 6 : jsDay - 1;
      const hourIdx = d.getHours();
      matrix[rowIdx][hourIdx] += (sliceEnd - cursor) * scale;
      cursor = sliceEnd;
    }
  }

  return matrix;
}

/**
 * Construye mapa diario YYYY-MM-DD -> ms para el Heatmap calendario,
 * aplicando opcionalmente la escala de normalización diaria.
 */
export function buildDailyHeatmapMap(
  intervals: ResolvedTimeInterval[],
  dailyNorm?: Record<string, DailyNormalizationInfo>
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const iv of intervals) {
    const parts = splitIntervalIntoBuckets(iv.startMs, iv.endMs, 'day');
    for (const part of parts) {
      const scale = dailyNorm?.[part.key]?.scale ?? 1;
      map[part.key] = (map[part.key] || 0) + part.ms * scale;
    }
  }
  return map;
}

export function formatHoursValue(ms: number): string {
  const hours = ms / (1000 * 60 * 60);
  if (hours === 0) return '0h';
  if (hours < 0.1) {
    const mins = Math.max(1, Math.round(ms / (1000 * 60)));
    return `${mins}m`;
  }
  if (hours < 10) return `${hours.toFixed(1)}h`;
  return `${Math.round(hours * 10) / 10}h`;
}

export function formatCostEur(ms: number, hourlyRateEur: number): string {
  const eur = (ms / (1000 * 60 * 60)) * hourlyRateEur;
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: eur >= 100 ? 0 : 2
  }).format(eur);
}

export function formatMetricValue(
  ms: number,
  unit: 'hours' | 'eur',
  hourlyRateEur: number
): string {
  return unit === 'eur' ? formatCostEur(ms, hourlyRateEur) : formatHoursValue(ms);
}
