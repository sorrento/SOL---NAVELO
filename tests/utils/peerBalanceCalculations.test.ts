import { describe, expect, it } from 'vitest';
import {
  calculateNettingMatrix,
  calculatePerspectiveSummary,
  sumDirectedDebt
} from '../../src/utils/peerBalanceCalculations';
import type { PeerTransaction } from '../../src/types/peerBalance';

const makeTx = (overrides: Partial<PeerTransaction>): PeerTransaction => ({
  id: 'tx-1',
  debtorId: 'milenko',
  debtorName: 'Milenko',
  creditorId: 'julio',
  creditorName: 'Julio',
  amount: 100,
  currency: 'EUR',
  date: '2026-01-10',
  reason: 'Gasto compartido',
  createdAt: '2026-01-10T10:00:00.000Z',
  createdBy: 'brain@npr.cl',
  updatedAt: '2026-01-10T10:00:00.000Z',
  updatedBy: 'brain@npr.cl',
  auditTrail: [],
  ...overrides
});

describe('sumDirectedDebt', () => {
  it('suma deudas en EUR y CLP y las convierte con la tasa dada', () => {
    const txs: PeerTransaction[] = [
      makeTx({ id: '1', debtorId: 'milenko', creditorId: 'julio', amount: 50, currency: 'EUR' }),
      makeTx({ id: '2', debtorId: 'milenko', creditorId: 'julio', amount: 100_000, currency: 'CLP' }),
      // Dirección inversa no debe sumarse
      makeTx({ id: '3', debtorId: 'julio', creditorId: 'milenko', amount: 200, currency: 'EUR' })
    ];

    const result = sumDirectedDebt(txs, 'milenko', 'julio', 1000);

    expect(result).toEqual({
      eur: 50,
      clp: 100_000,
      totalInEur: 150
    });
  });

  it('evita división por cero si rateEurToClp <= 0', () => {
    const txs = [makeTx({ amount: 50_000, currency: 'CLP' })];

    const result = sumDirectedDebt(txs, 'milenko', 'julio', 0);

    expect(result).toEqual({ eur: 0, clp: 50_000, totalInEur: 0 });
  });
});

describe('calculateNettingMatrix', () => {
  it('ignora transacciones saldadas y netea deudas cruzadas entre dos entidades', () => {
    const txs: PeerTransaction[] = [
      // Milenko debe 100 EUR a Julio
      makeTx({ id: '1', debtorId: 'milenko', creditorId: 'julio', amount: 100, currency: 'EUR' }),
      // Julio debe 150_000 CLP (= 150 EUR a tasa 1000) a Milenko
      makeTx({ id: '2', debtorId: 'julio', creditorId: 'milenko', amount: 150_000, currency: 'CLP' }),
      // Transacción ya saldada: debe ignorarse
      makeTx({
        id: '3',
        debtorId: 'milenko',
        creditorId: 'ivan',
        amount: 500,
        currency: 'EUR',
        isSettled: true
      })
    ];

    const matrix = calculateNettingMatrix(txs, 1000);

    expect(matrix).toHaveLength(1);
    expect(matrix[0]).toMatchObject({
      entityAId: 'milenko',
      entityBId: 'julio',
      aOwesB_EUR: 100,
      bOwesA_CLP: 150_000,
      netBalanceEur: 50,
      netBalanceClp: 50_000,
      debtorId: 'julio',
      creditorId: 'milenko',
      netAmountEur: 50,
      netAmountClp: 50_000,
      summaryText: 'Julio le debe a Milenko'
    });
  });

  it('marca cuentas saldadas cuando la diferencia neta está dentro de la tolerancia (<= 0.01 EUR)', () => {
    const txs: PeerTransaction[] = [
      makeTx({ id: '1', debtorId: 'milenko', creditorId: 'julio', amount: 100, currency: 'EUR' }),
      makeTx({ id: '2', debtorId: 'julio', creditorId: 'milenko', amount: 100, currency: 'EUR' })
    ];

    const matrix = calculateNettingMatrix(txs, 1000);

    expect(matrix).toHaveLength(1);
    expect(matrix[0].debtorId).toBeNull();
    expect(matrix[0].creditorId).toBeNull();
    expect(matrix[0].summaryText).toBe('Cuentas saldadas (Saldo neto $0)');
  });
});

describe('calculatePerspectiveSummary', () => {
  it('calcula totales por pagar, por cobrar y saldo neto desde la perspectiva de una entidad', () => {
    const txs: PeerTransaction[] = [
      // Julio debe 200 EUR a Milenko
      makeTx({ id: '1', debtorId: 'julio', creditorId: 'milenko', amount: 200, currency: 'EUR' }),
      // Milenko debe 50_000 CLP (= 50 EUR) a Iván
      makeTx({ id: '2', debtorId: 'milenko', creditorId: 'ivan', amount: 50_000, currency: 'CLP' })
    ];

    const summary = calculatePerspectiveSummary('milenko', txs, 1000);

    expect(summary.entityId).toBe('milenko');
    expect(summary.totalOwedToMeEur).toBe(200);
    expect(summary.totalOwedToMeClp).toBe(0);
    expect(summary.totalIOweEur).toBe(0);
    expect(summary.totalIOweClp).toBe(50_000);
    expect(summary.netBalanceEur).toBe(150);
    expect(summary.netBalanceClp).toBe(150_000);
    expect(summary.balancesWithOthers).toHaveLength(2);
  });
});
