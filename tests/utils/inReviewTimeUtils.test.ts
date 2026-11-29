import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORICAL_SEGMENT_MS,
  distributeDisjointAcrossSeries,
  formatElapsedClock,
  getTicketInReviewDurationMs,
  getTicketInReviewIntervals,
  mergeOverlappingIntervals,
  reconstructInReviewSegmentsFromComments,
  splitIntervalIntoBuckets
} from '../../src/utils/inReviewTimeUtils';
import type { Ticket, TicketComment } from '../../src/types/ticket';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: 't-1',
  title: 'Test',
  description: 'Desc',
  category: 'bug',
  priority: 'normal',
  status: 'tech_review',
  authorId: 'u-1',
  authorName: 'User',
  authorEmail: 'user@acme.com',
  createdAt: '2026-01-10T08:00:00.000Z',
  updatedAt: '2026-01-10T08:00:00.000Z',
  ...overrides
});

describe('formatElapsedClock', () => {
  it('formatea milisegundos en HH:MM:SS y limita negativos a 00:00:00', () => {
    expect(formatElapsedClock(-1000)).toBe('00:00:00');
    expect(formatElapsedClock(3661 * 1000)).toBe('01:01:01');
  });
});

describe('getTicketInReviewIntervals & getTicketInReviewDurationMs', () => {
  it('limita un segmento abierto al máximo histórico de 3 horas', () => {
    const start = Date.parse('2026-01-10T08:00:00.000Z');
    const nowMs = start + 5 * 60 * 60 * 1000; // 5h después
    const ticket = makeTicket({
      status: 'tech_review',
      inReviewSegments: [{ startedAt: '2026-01-10T08:00:00.000Z' }]
    });

    const intervals = getTicketInReviewIntervals(ticket, nowMs);

    expect(intervals).toHaveLength(1);
    expect(intervals[0]).toEqual({
      startMs: start,
      endMs: start + MAX_HISTORICAL_SEGMENT_MS,
      isOpen: true,
      capped: true
    });
    expect(getTicketInReviewDurationMs(ticket, nowMs)).toBe(MAX_HISTORICAL_SEGMENT_MS);
  });

  it('no suma tiempo de segmento abierto si el ticket está pausado', () => {
    const start = Date.parse('2026-01-10T08:00:00.000Z');
    const nowMs = start + 60 * 60 * 1000;
    const ticket = makeTicket({
      status: 'tech_review',
      inReviewPaused: true,
      inReviewSegments: [{ startedAt: '2026-01-10T08:00:00.000Z' }]
    });

    expect(getTicketInReviewIntervals(ticket, nowMs)).toEqual([]);
    expect(getTicketInReviewDurationMs(ticket, nowMs)).toBe(0);
  });
});

describe('mergeOverlappingIntervals', () => {
  it('fusiona intervalos solapados y adyacentes y descarta inválidos', () => {
    const merged = mergeOverlappingIntervals([
      { startMs: 100, endMs: 200 },
      { startMs: 150, endMs: 300 },
      { startMs: 300, endMs: 400 },
      { startMs: 500, endMs: 500 }, // inválido (duración 0)
      { startMs: 600, endMs: 700 }
    ]);

    expect(merged).toEqual([
      { startMs: 100, endMs: 400, isOpen: false },
      { startMs: 600, endMs: 700, isOpen: false }
    ]);
  });
});

describe('distributeDisjointAcrossSeries', () => {
  it('divide equitativamente el tiempo cuando dos series se solapan', () => {
    const slices = distributeDisjointAcrossSeries([
      { seriesKey: 'ProyectoA', intervals: [{ startMs: 0, endMs: 100, isOpen: false }] },
      { seriesKey: 'ProyectoB', intervals: [{ startMs: 50, endMs: 150, isOpen: false }] }
    ]);

    expect(slices).toEqual([
      { seriesKey: 'ProyectoA', startMs: 0, endMs: 50, weight: 1 },
      { seriesKey: 'ProyectoA', startMs: 50, endMs: 100, weight: 0.5 },
      { seriesKey: 'ProyectoB', startMs: 50, endMs: 100, weight: 0.5 },
      { seriesKey: 'ProyectoB', startMs: 100, endMs: 150, weight: 1 }
    ]);
  });
});

describe('splitIntervalIntoBuckets', () => {
  it('parte un intervalo que cruza la medianoche en buckets diarios exactos', () => {
    const start = new Date(2026, 0, 10, 23, 0, 0).getTime();
    const end = new Date(2026, 0, 11, 2, 0, 0).getTime();

    const buckets = splitIntervalIntoBuckets(start, end, 'day');

    expect(buckets).toEqual([
      { key: '2026-01-10', ms: 60 * 60 * 1000 },
      { key: '2026-01-11', ms: 2 * 60 * 60 * 1000 }
    ]);
  });
});

describe('reconstructInReviewSegmentsFromComments', () => {
  it('reconstruye tramos cerrados y recorta los que exceden maxSegmentMs', () => {
    const ticket = makeTicket({ status: 'resuelto' });
    const comments: TicketComment[] = [
      {
        id: 'c1',
        ticketId: 't-1',
        authorId: 'd1',
        authorName: 'Dev',
        authorRole: 'dev',
        content: 'Tomando',
        statusChange: { from: 'abierto', to: 'tech_review' },
        createdAt: '2026-01-10T09:00:00.000Z'
      },
      {
        id: 'c2',
        ticketId: 't-1',
        authorId: 'd1',
        authorName: 'Dev',
        authorRole: 'dev',
        content: 'Resuelto',
        statusChange: { from: 'tech_review', to: 'resuelto' },
        createdAt: '2026-01-10T14:00:00.000Z' // 5h > 3h cap
      }
    ];

    const { segments, cappedCount } = reconstructInReviewSegmentsFromComments(ticket, comments);

    expect(cappedCount).toBe(1);
    expect(segments).toEqual([
      {
        startedAt: '2026-01-10T09:00:00.000Z',
        endedAt: '2026-01-10T12:00:00.000Z',
        capped: true,
        source: 'backfill'
      }
    ]);
  });
});
