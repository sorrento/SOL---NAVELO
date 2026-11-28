import { describe, expect, it } from 'vitest';
import {
  getTicketWaitingFor,
  getWaitingForAfterComment,
  getWaitingForAfterStatusChange
} from '../../src/utils/ticketFlow';

describe('getTicketWaitingFor', () => {
  it('respeta waitingFor explícito cuando ya es user o dev', () => {
    expect(getTicketWaitingFor({ status: 'abierto', waitingFor: 'user' })).toBe('user');
    expect(getTicketWaitingFor({ status: 'validar_usuario', waitingFor: 'dev' })).toBe('dev');
  });

  it('retorna dev cuando el ticket está en pendiente_despliegue', () => {
    expect(
      getTicketWaitingFor({ status: 'pendiente_despliegue', lastActorRole: 'dev' })
    ).toBe('dev');
  });

  it('retorna dev cuando el último actor tuvo rol user', () => {
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorRole: 'user' })
    ).toBe('dev');
  });

  it('retorna user cuando lastActorEmail es brain@npr.cl (dev principal)', () => {
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorEmail: '  BRAIN@NPR.CL ' })
    ).toBe('user');
  });

  it('retorna dev cuando el último actor es otro usuario interno conocido', () => {
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorEmail: 'bladerunner@npr.cl' })
    ).toBe('dev');
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorEmail: 'boss@npr.cl' })
    ).toBe('dev');
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorName: 'Iván Pérez' })
    ).toBe('dev');
    expect(
      getTicketWaitingFor({ status: 'en_revision', lastActorName: 'Julio Gómez' })
    ).toBe('dev');
  });

  it('retorna dev cuando el último actor es el autor del ticket y no es brain@npr.cl', () => {
    expect(
      getTicketWaitingFor({
        status: 'en_revision',
        lastActorEmail: 'cliente@empresa.cl',
        authorEmail: 'CLIENTE@EMPRESA.CL'
      })
    ).toBe('dev');
  });

  it('retorna user para estados validar_usuario o requiere_info sin actor previo', () => {
    expect(getTicketWaitingFor({ status: 'validar_usuario' })).toBe('user');
    expect(getTicketWaitingFor({ status: 'requiere_info' })).toBe('user');
  });

  it('infiere según authorEmail cuando no hay lastActorRole pero sí authorId', () => {
    expect(
      getTicketWaitingFor({
        status: 'abierto',
        authorId: 'u1',
        authorEmail: 'brain@npr.cl'
      })
    ).toBe('user');

    expect(
      getTicketWaitingFor({
        status: 'abierto',
        authorId: 'u2',
        authorEmail: 'cliente@acme.com'
      })
    ).toBe('dev');
  });
});

describe('getWaitingForAfterStatusChange', () => {
  it('asigna user al pasar a requiere_info o validar_usuario', () => {
    expect(getWaitingForAfterStatusChange({ status: 'en_revision', waitingFor: 'dev' }, 'requiere_info')).toBe('user');
    expect(getWaitingForAfterStatusChange({ status: 'en_revision', waitingFor: 'dev' }, 'validar_usuario')).toBe('user');
  });

  it('asigna dev al pasar a pendiente_despliegue', () => {
    expect(getWaitingForAfterStatusChange({ status: 'en_revision', waitingFor: 'user' }, 'pendiente_despliegue')).toBe('dev');
  });

  it('delega en getTicketWaitingFor para otros estados', () => {
    expect(getWaitingForAfterStatusChange({ status: 'abierto', lastActorRole: 'user' }, 'en_revision')).toBe('dev');
  });
});

describe('getWaitingForAfterComment', () => {
  it('prioriza el nuevo estado si fuerza user o dev', () => {
    expect(getWaitingForAfterComment('user', 'validar_usuario')).toBe('user');
    expect(getWaitingForAfterComment('dev', 'pendiente_despliegue')).toBe('dev');
  });

  it('alterna al otro actor cuando no hay cambio de estado forzado', () => {
    expect(getWaitingForAfterComment('dev')).toBe('user');
    expect(getWaitingForAfterComment('user')).toBe('dev');
    expect(getWaitingForAfterComment('dev', 'en_revision')).toBe('user');
  });
});
