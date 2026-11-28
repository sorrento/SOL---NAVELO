import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/config/firebase', () => ({
  db: {}
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  updateDoc: vi.fn(),
  writeBatch: vi.fn()
}));

import {
  computeNextInReviewFields,
  ticketInReviewService
} from '../../src/services/ticketInReviewService';
import {
  getLocalTickets,
  saveLocalComments,
  saveLocalTickets
} from '../../src/services/ticketLocalStore';
import type { Ticket, TicketComment } from '../../src/types/ticket';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    }
  };
}

describe('computeNextInReviewFields', () => {
  it('abre un nuevo segmento live al entrar en en_revision', () => {
    const res = computeNextInReviewFields(
      { status: 'abierto', inReviewSegments: [], inReviewPaused: false },
      'en_revision',
      '2026-01-10T10:00:00.000Z'
    );

    expect(res).toEqual({
      inReviewSegments: [{ startedAt: '2026-01-10T10:00:00.000Z', source: 'live' }],
      inReviewPaused: false,
      inReviewPausedAt: null,
      inReviewTotalMs: 0
    });
  });

  it('cierra el segmento abierto y actualiza inReviewTotalMs al salir de en_revision', () => {
    const res = computeNextInReviewFields(
      {
        status: 'en_revision',
        inReviewSegments: [{ startedAt: '2026-01-10T10:00:00.000Z', source: 'live' }],
        inReviewPaused: false
      },
      'validar_usuario',
      '2026-01-10T11:30:00.000Z'
    );

    expect(res).toEqual({
      inReviewSegments: [
        {
          startedAt: '2026-01-10T10:00:00.000Z',
          endedAt: '2026-01-10T11:30:00.000Z',
          source: 'live'
        }
      ],
      inReviewPaused: false,
      inReviewPausedAt: null,
      inReviewTotalMs: 90 * 60 * 1000
    });
  });
});

describe('ticketInReviewService (modo local)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-10T12:00:00.000Z'));
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('window', { dispatchEvent: vi.fn() });
    vi.stubGlobal('Event', class FakeEvent {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('pausa y reanuda un ticket en_revision actualizando segmentos y total', async () => {
    saveLocalTickets([
      {
        id: 't-1',
        title: 'Ticket',
        description: 'Desc',
        category: 'bug',
        priority: 'normal',
        status: 'en_revision',
        authorId: 'u-1',
        authorName: 'User',
        authorEmail: 'u@acme.com',
        createdAt: '2026-01-10T10:00:00.000Z',
        updatedAt: '2026-01-10T10:00:00.000Z',
        inReviewSegments: [{ startedAt: '2026-01-10T10:00:00.000Z', source: 'live' }]
      } as Ticket
    ]);

    await ticketInReviewService.toggleInReviewPause('t-1', true);

    let [updated] = getLocalTickets();
    expect(updated.inReviewPaused).toBe(true);
    expect(updated.inReviewPausedAt).toBe('2026-01-10T12:00:00.000Z');
    expect(updated.inReviewTotalMs).toBe(2 * 60 * 60 * 1000);

    vi.setSystemTime(new Date('2026-01-10T13:00:00.000Z'));
    await ticketInReviewService.toggleInReviewPause('t-1', false);

    [updated] = getLocalTickets();
    expect(updated.inReviewPaused).toBe(false);
    expect(updated.inReviewSegments).toHaveLength(2);
    expect(updated.inReviewSegments?.[1]).toEqual({
      startedAt: '2026-01-10T13:00:00.000Z',
      source: 'live'
    });
  });

  it('reconstruye segmentos históricos en backfill respetando el flag force', async () => {
    saveLocalTickets([
      {
        id: 't-backfill',
        title: 'Histórico',
        description: 'Desc',
        category: 'bug',
        priority: 'normal',
        status: 'resuelto',
        authorId: 'u-1',
        authorName: 'User',
        authorEmail: 'u@acme.com',
        createdAt: '2026-01-10T08:00:00.000Z',
        updatedAt: '2026-01-10T10:00:00.000Z'
      } as Ticket
    ]);
    saveLocalComments('t-backfill', [
      {
        id: 'c1',
        ticketId: 't-backfill',
        authorId: 'd1',
        authorName: 'Dev',
        authorRole: 'dev',
        content: 'En revisión',
        statusChange: { from: 'abierto', to: 'en_revision' },
        createdAt: '2026-01-10T09:00:00.000Z'
      },
      {
        id: 'c2',
        ticketId: 't-backfill',
        authorId: 'd1',
        authorName: 'Dev',
        authorRole: 'dev',
        content: 'Resuelto',
        statusChange: { from: 'en_revision', to: 'resuelto' },
        createdAt: '2026-01-10T10:00:00.000Z'
      }
    ] as TicketComment[]);

    const firstRun = await ticketInReviewService.backfillHistoricalInReviewSegments();
    expect(firstRun).toEqual({ processed: 1, updated: 1, cappedCount: 0 });

    const secondRun = await ticketInReviewService.backfillHistoricalInReviewSegments();
    expect(secondRun).toEqual({ processed: 0, updated: 0, cappedCount: 0 });
  });
});
