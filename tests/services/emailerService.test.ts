import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/config/firebase', () => ({
  db: {}
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => ({ name })),
  doc: vi.fn((_db, col: string, id: string) => ({ col, id })),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(async () => {}),
  updateDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  addDoc: vi.fn(async () => ({ id: 'rep-1' })),
  query: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn(),
  where: vi.fn(),
  limit: vi.fn()
}));

import { addDoc, setDoc, updateDoc } from 'firebase/firestore';
import { emailerService } from '../../src/services/emailerService';

describe('emailerService.generateReportWithAI', () => {
  it('detecta semáforo rojo y bloqueantes cuando hay palabras críticas', async () => {
    const sections = await emailerService.generateReportWithAI({
      companyName: 'Acme',
      clientName: 'Ana',
      rawNotes: '- Bloqueo crítico en pasarela de pagos\n- Validar acceso cliente'
    });

    expect(sections.statusLight).toBe('red');
    expect(sections.statusMessage).toBe('Atención requerida');
    expect(sections.subject).toBe('[Reporte NPR] [RED] Atención requerida - Acme');
    expect(sections.blockers).toContain('Bloqueo crítico en pasarela de pagos');
    expect(sections.expectedActions[0].action).toBe('Validar acceso cliente');
  });

  it('detecta semáforo amarillo ante retrasos o dudas', async () => {
    const sections = await emailerService.generateReportWithAI({
      companyName: 'Beta',
      clientName: 'Luis',
      rawNotes: '- Hay un retraso menor en QA'
    });

    expect(sections.statusLight).toBe('yellow');
    expect(sections.statusMessage).toBe('Poner atención');
  });

  it('usa semáforo verde y valores por defecto cuando las notas están vacías', async () => {
    const sections = await emailerService.generateReportWithAI({
      companyName: 'Gamma',
      clientName: 'Sofía',
      rawNotes: ''
    });

    expect(sections.statusLight).toBe('green');
    expect(sections.statusMessage).toBe('Todo OK');
    expect(sections.statusBullets).toHaveLength(1);
    expect(sections.expectedActions).toHaveLength(1);
  });
});

describe('emailerService (persistencia)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normaliza campos al guardar un cliente nuevo', async () => {
    const id = await emailerService.saveClient(
      {
        companyName: '  Acme SA  ',
        clientName: '  Ana  ',
        recipientEmails: [' a@acme.com ', '', 'b@acme.com']
      },
      'user-1'
    );

    expect(id).toMatch(/^client_/);
    expect(setDoc).toHaveBeenCalledOnce();
    const savedPayload = vi.mocked(setDoc).mock.calls[0][1] as Record<string, unknown>;
    expect(savedPayload.companyName).toBe('Acme SA');
    expect(savedPayload.clientName).toBe('Ana');
    expect(savedPayload.recipientEmails).toEqual(['a@acme.com', 'b@acme.com']);
    expect(savedPayload.createdBy).toBe('user-1');
  });

  it('registra el reporte enviado y actualiza metadata del cliente', async () => {
    const reportId = await emailerService.saveSentReport({
      clientId: 'c-1',
      companyName: 'Acme',
      clientName: 'Ana',
      recipientEmails: ['a@acme.com'],
      sections: {
        subject: 'Asunto Test',
        statusLight: 'green',
        statusMessage: 'Todo OK',
        abstract: 'Resumen',
        statusBullets: [],
        expectedActions: [],
        blockers: [],
        pastWeekWork: [],
        nextWeekPlan: []
      },
      htmlContent: '<p>Reporte</p>',
      sentBy: 'dev@npr.cl'
    });

    expect(reportId).toBe('rep-1');
    expect(addDoc).toHaveBeenCalledOnce();
    expect(updateDoc).toHaveBeenCalledOnce();
  });
});
