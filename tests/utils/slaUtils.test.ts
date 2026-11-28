import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateTicketSla, formatDuration } from '../../src/utils/slaUtils';
import type { Ticket, TicketComment } from '../../src/types/ticket';

const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: 't-1',
  title: 'Error en login',
  description: 'No permite iniciar sesión',
  category: 'bug',
  priority: 'urgent',
  status: 'abierto',
  authorId: 'u-1',
  authorName: 'Cliente',
  authorEmail: 'cliente@acme.com',
  createdAt: '2026-01-10T10:00:00.000Z',
  updatedAt: '2026-01-10T10:00:00.000Z',
  ...overrides
});

describe('formatDuration', () => {
  it('formatea 0 o negativos como 0m', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(-5000)).toBe('0m');
  });

  it('formatea minutos menores a una hora con mínimo de 1m', () => {
    expect(formatDuration(10_000)).toBe('1m');
    expect(formatDuration(45 * 60 * 1000)).toBe('45m');
  });

  it('formatea horas exactas y días con horas restantes', () => {
    expect(formatDuration(3 * 60 * 60 * 1000)).toBe('3h');
    expect(formatDuration(24 * 60 * 60 * 1000)).toBe('1d');
    expect(formatDuration(27 * 60 * 60 * 1000)).toBe('1d 3h');
  });
});

describe('calculateTicketSla', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('marca warning cuando un ticket abierto supera el 75% del objetivo sin incumplir', () => {
    // Urgent taken target = 2h -> 75% = 1h30m. Probamos a 1h40m.
    vi.setSystemTime(new Date('2026-01-10T11:40:00.000Z'));
    const ticket = makeTicket({ priority: 'urgent', status: 'abierto' });

    const sla = calculateTicketSla(ticket);

    expect(sla.taken.isCompleted).toBe(false);
    expect(sla.taken.isBreached).toBe(false);
    expect(sla.taken.status).toBe('warning');
    expect(sla.taken.elapsedFormatted).toBe('1h');
    expect(sla.hasBreachedSla).toBe(false);
  });

  it('marca breached cuando un ticket supera el tiempo objetivo', () => {
    // Urgent taken target = 2h -> a las 3h debe estar breached
    vi.setSystemTime(new Date('2026-01-10T13:00:00.000Z'));
    const ticket = makeTicket({ priority: 'urgent', status: 'abierto' });

    const sla = calculateTicketSla(ticket);

    expect(sla.taken.isBreached).toBe(true);
    expect(sla.taken.status).toBe('breached');
    expect(sla.hasBreachedSla).toBe(true);
  });

  it('calcula métricas met cuando se cumplen todos los hitos dentro de plazo', () => {
    vi.setSystemTime(new Date('2026-01-10T18:00:00.000Z'));
    const ticket = makeTicket({
      priority: 'normal', // 8h taken, 48h firstSolution, 120h finalSolution
      status: 'resuelto',
      takenAt: '2026-01-10T12:00:00.000Z', // 2h
      firstResolvedAt: '2026-01-10T15:00:00.000Z', // 5h
      finalResolvedAt: '2026-01-10T17:00:00.000Z' // 7h
    });

    const sla = calculateTicketSla(ticket);

    expect(sla.taken.status).toBe('met');
    expect(sla.taken.elapsedMs).toBe(2 * 60 * 60 * 1000);
    expect(sla.firstSolution.status).toBe('met');
    expect(sla.firstSolution.elapsedMs).toBe(5 * 60 * 60 * 1000);
    expect(sla.finalSolution.status).toBe('met');
    expect(sla.finalSolution.elapsedMs).toBe(7 * 60 * 60 * 1000);
    expect(sla.hasBreachedSla).toBe(false);
  });

  it('descuenta el tiempo de espera del cliente del SLA de solución final', () => {
    vi.setSystemTime(new Date('2026-01-11T10:00:00.000Z'));
    // Ticket urgente (target final = 24h)
    // Creado a las 10:00, resuelto 30h después (11-ene 16:00)
    // Pero 20h estuvo esperando al cliente (10:00+2h=12:00 hasta 11-ene 08:00)
    // Tiempo neto dev = 10h (< 24h => met!)
    const ticket = makeTicket({
      priority: 'urgent',
      status: 'resuelto',
      takenAt: '2026-01-10T11:00:00.000Z',
      firstResolvedAt: '2026-01-10T12:00:00.000Z',
      finalResolvedAt: '2026-01-11T16:00:00.000Z'
    });

    const comments: TicketComment[] = [
      {
        id: 'c-1',
        ticketId: 't-1',
        authorId: 'dev-1',
        authorName: 'Dev',
        authorRole: 'dev',
        content: 'Por favor validar',
        statusChange: { from: 'en_revision', to: 'validar_usuario' },
        createdAt: '2026-01-10T12:00:00.000Z'
      },
      {
        id: 'c-2',
        ticketId: 't-1',
        authorId: 'u-1',
        authorName: 'Cliente',
        authorRole: 'user',
        content: 'Ya validé, falta un ajuste',
        createdAt: '2026-01-11T08:00:00.000Z'
      }
    ];

    const sla = calculateTicketSla(ticket, comments);

    expect(sla.rawTotalElapsedMs).toBe(30 * 60 * 60 * 1000);
    expect(sla.clientWaitMs).toBe(20 * 60 * 60 * 1000);
    expect(sla.netDevElapsedMs).toBe(10 * 60 * 60 * 1000);
    expect(sla.clientWaitPercentage).toBe(67);
    expect(sla.finalSolution.isBreached).toBe(false);
    expect(sla.finalSolution.status).toBe('met');
  });
});
