import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateTicketSla, formatDuration } from '../../src/utils/slaUtils';
import { Ticket } from '../../src/types/ticket';

describe('formatDuration', () => {
  it('formats durations across minutes, hours, and days', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45 * 60 * 1000)).toBe('45m');
    expect(formatDuration(5 * 60 * 60 * 1000)).toBe('5h');
    expect(formatDuration(26 * 60 * 60 * 1000)).toBe('1d 2h');
  });
});

describe('calculateTicketSla', () => {
  const baseTime = new Date('2026-04-10T10:00:00.000Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(baseTime);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
    id: 'NAV-0001',
    title: 'Test Request',
    description: 'Test',
    category: 'maintenance',
    priority: 'normal',
    status: 'submitted',
    authorId: 'captain_1',
    authorName: 'Capt. Ledra Ena',
    authorEmail: 'capt.ledra.ena@navelo.fleet',
    createdAt: new Date(baseTime).toISOString(),
    updatedAt: new Date(baseTime).toISOString(),
    ...overrides
  });

  it('marks warning when open request exceeds 75% of target', () => {
    const t = makeTicket({
      priority: 'normal', // taken target 8h -> 75% = 6h
      createdAt: new Date(baseTime - 7 * 60 * 60 * 1000).toISOString()
    });
    const sla = calculateTicketSla(t);
    expect(sla.taken.status).toBe('warning');
    expect(sla.taken.isBreached).toBe(false);
  });

  it('marks breached when request exceeds target', () => {
    const t = makeTicket({
      priority: 'urgent', // taken target 2h
      createdAt: new Date(baseTime - 3 * 60 * 60 * 1000).toISOString()
    });
    const sla = calculateTicketSla(t);
    expect(sla.taken.status).toBe('breached');
    expect(sla.hasBreachedSla).toBe(true);
  });

  it('computes met metrics when closed within targets', () => {
    const created = new Date(baseTime - 24 * 60 * 60 * 1000);
    const t = makeTicket({
      priority: 'normal',
      status: 'closed',
      createdAt: created.toISOString(),
      takenAt: new Date(created.getTime() + 1 * 60 * 60 * 1000).toISOString(),
      firstResolvedAt: new Date(created.getTime() + 6 * 60 * 60 * 1000).toISOString(),
      finalResolvedAt: new Date(created.getTime() + 12 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(created.getTime() + 12 * 60 * 60 * 1000).toISOString()
    });
    const sla = calculateTicketSla(t);
    expect(sla.taken.status).toBe('met');
    expect(sla.firstSolution.status).toBe('met');
    expect(sla.finalSolution.status).toBe('met');
  });

  it('tracks 3-way captain, owner, and tech wait segments', () => {
    const created = new Date(baseTime - 10 * 60 * 60 * 1000);
    const t = makeTicket({
      status: 'closed',
      createdAt: created.toISOString(),
      finalResolvedAt: new Date(baseTime).toISOString(),
      updatedAt: new Date(baseTime).toISOString()
    });
    const sla = calculateTicketSla(t, [
      {
        id: 'c1',
        ticketId: 'NAV-0001',
        authorId: 'owner_1',
        authorName: 'Owner',
        authorRole: 'owner',
        content: 'Send to tech',
        statusChange: { from: 'submitted', to: 'tech_review' },
        createdAt: new Date(created.getTime() + 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'c2',
        ticketId: 'NAV-0001',
        authorId: 'tech_1',
        authorName: 'Tech',
        authorRole: 'tech',
        content: 'Delivered',
        statusChange: { from: 'in_execution', to: 'captain_validation' },
        createdAt: new Date(created.getTime() + 7 * 60 * 60 * 1000).toISOString()
      }
    ]);
    expect(sla.ownerWaitMs).toBe(2 * 60 * 60 * 1000);
    expect(sla.techWaitMs).toBe(5 * 60 * 60 * 1000);
    expect(sla.captainWaitMs).toBe(3 * 60 * 60 * 1000);
  });
});
