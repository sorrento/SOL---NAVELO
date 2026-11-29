import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOCAL_COMMENTS_KEY,
  LOCAL_STORAGE_KEY,
  computeAccumulatedClientWaitMs,
  getLocalComments,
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

describe('ticketLocalStore', () => {
  let dispatchEventMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const storage = createMemoryStorage();
    dispatchEventMock = vi.fn();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { dispatchEvent: dispatchEventMock });
    vi.stubGlobal('Event', class FakeEvent {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('seeds demo fleet tickets when empty and returns empty on corrupt JSON', () => {
    const seeded = getLocalTickets();
    expect(seeded.length).toBeGreaterThan(0);
    expect(seeded[0].id).toMatch(/^NAV-/);

    localStorage.setItem(LOCAL_STORAGE_KEY, '{json-invalido');
    expect(getLocalTickets()).toEqual([]);
  });

  it('guarda y recupera tickets y emite el evento ticketator_storage_updated', () => {
    const tickets = [{ id: 't-1', title: 'Bug' } as Ticket];

    saveLocalTickets(tickets);

    expect(getLocalTickets()).toEqual(tickets);
    expect(dispatchEventMock).toHaveBeenCalledOnce();
    expect(dispatchEventMock.mock.calls[0][0].type).toBe('ticketator_storage_updated');
  });

  it('guarda y recupera comentarios por ticketId y tolera JSON corrupto', () => {
    const comments = [{ id: 'c-1', ticketId: 't-9', content: 'Hola' } as TicketComment];

    saveLocalComments('t-9', comments);
    expect(getLocalComments('t-9')).toEqual(comments);

    localStorage.setItem(`${LOCAL_COMMENTS_KEY}_t-9`, 'corrupto');
    expect(getLocalComments('t-9')).toEqual([]);
  });
});

describe('computeAccumulatedClientWaitMs', () => {
  it('adds elapsed time from clientEnteredAt when waiting on captain', () => {
    const total = computeAccumulatedClientWaitMs(
      {
        status: 'captain_validation',
        category: 'maintenance',
        waitingFor: 'captain',
        clientWaitTimeMs: 1_000,
        clientEnteredAt: '2026-01-10T10:00:00.000Z',
        createdAt: '2026-01-10T08:00:00.000Z'
      },
      '2026-01-10T10:05:00.000Z'
    );

    expect(total).toBe(1_000 + 5 * 60 * 1000);
  });

  it('does not add wait time when waiting on tech', () => {
    const total = computeAccumulatedClientWaitMs(
      {
        status: 'tech_review',
        category: 'maintenance',
        waitingFor: 'tech',
        clientWaitTimeMs: 4_500,
        clientEnteredAt: '2026-01-10T10:00:00.000Z',
        createdAt: '2026-01-10T08:00:00.000Z'
      },
      '2026-01-10T10:05:00.000Z'
    );

    expect(total).toBe(4_500);
  });
});
