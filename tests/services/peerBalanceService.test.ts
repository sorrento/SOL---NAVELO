import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/config/firebase', () => ({
  db: {}
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(async () => ({ exists: () => false })),
  setDoc: vi.fn(async () => {}),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn()
}));

import { peerBalanceService } from '../../src/services/peerBalanceService';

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

describe('peerBalanceService.getExchangeRate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('retorna tasa cacheada localmente del mismo día sin llamar a red', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem(
      'ticketator_peer_exchange_rate',
      JSON.stringify({
        rateEurToClp: 1050.25,
        date: '2026-01-15',
        source: 'cache',
        lastUpdated: '2026-01-15T09:00:00.000Z'
      })
    );

    const rate = await peerBalanceService.getExchangeRate();

    expect(rate.rateEurToClp).toBe(1050.25);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('consulta open.er-api.com cuando no hay cache vigente', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ rates: { CLP: 1020.456 } })
    }));
    vi.stubGlobal('fetch', fetchMock);

    const rate = await peerBalanceService.getExchangeRate();

    expect(rate.rateEurToClp).toBe(1020.46);
    expect(rate.date).toBe('2026-01-15');
    expect(rate.source).toBe('open.er-api.com (EUR/CLP Oficial)');
    expect(rate.isFallback).toBeUndefined();
  });

  it('retorna fallback observable con isFallback=true y warning cuando fallan ambas APIs', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Offline');
      })
    );

    const rate = await peerBalanceService.getExchangeRate();

    expect(rate.rateEurToClp).toBe(1035);
    expect(rate.isFallback).toBe(true);
    expect(rate.warning).toContain('No se pudo obtener el tipo de cambio en línea');
    expect(warnSpy).toHaveBeenCalled();
  });
});
