import {
  EntityPerspectiveSummary,
  NettingPairBalance,
  PEER_ENTITIES,
  PeerEntityId,
  PeerTransaction
} from '../types/peerBalance';

export function formatCurrencyAmount(amount: number, currency: 'EUR' | 'CLP'): string {
  if (currency === 'EUR') {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Math.round(amount));
}

export function sumDirectedDebt(
  transactions: PeerTransaction[],
  debtorId: PeerEntityId,
  creditorId: PeerEntityId,
  rateEurToClp: number
): { eur: number; clp: number; totalInEur: number } {
  let eur = 0;
  let clp = 0;
  for (const tx of transactions) {
    if (tx.debtorId === debtorId && tx.creditorId === creditorId) {
      if (tx.currency === 'EUR') eur += tx.amount;
      else if (tx.currency === 'CLP') clp += tx.amount;
    }
  }
  const totalInEur = eur + (rateEurToClp > 0 ? clp / rateEurToClp : 0);
  return { eur, clp, totalInEur };
}

export function calculateNettingMatrix(
  transactions: PeerTransaction[],
  exchangeRateEurToClp: number
): NettingPairBalance[] {
  const activeTx = transactions.filter((t) => !t.isSettled);
  const pairBalances: NettingPairBalance[] = [];

  for (let i = 0; i < PEER_ENTITIES.length; i++) {
    for (let j = i + 1; j < PEER_ENTITIES.length; j++) {
      const entA = PEER_ENTITIES[i];
      const entB = PEER_ENTITIES[j];

      const aOwesB = sumDirectedDebt(activeTx, entA.id, entB.id, exchangeRateEurToClp);
      const bOwesA = sumDirectedDebt(activeTx, entB.id, entA.id, exchangeRateEurToClp);

      if (aOwesB.eur === 0 && aOwesB.clp === 0 && bOwesA.eur === 0 && bOwesA.clp === 0) {
        continue;
      }

      const netBalanceEur = bOwesA.totalInEur - aOwesB.totalInEur;
      const netBalanceClp = netBalanceEur * exchangeRateEurToClp;

      let debtorId: PeerEntityId | null = null;
      let creditorId: PeerEntityId | null = null;
      let summaryText = 'Cuentas saldadas (Saldo neto $0)';

      if (netBalanceEur > 0.01) {
        debtorId = entB.id;
        creditorId = entA.id;
        summaryText = `${entB.name} le debe a ${entA.name}`;
      } else if (netBalanceEur < -0.01) {
        debtorId = entA.id;
        creditorId = entB.id;
        summaryText = `${entA.name} le debe a ${entB.name}`;
      }

      pairBalances.push({
        entityAId: entA.id,
        entityAName: entA.name,
        entityBId: entB.id,
        entityBName: entB.name,
        aOwesB_EUR: aOwesB.eur,
        aOwesB_CLP: aOwesB.clp,
        bOwesA_EUR: bOwesA.eur,
        bOwesA_CLP: bOwesA.clp,
        netBalanceEur,
        netBalanceClp,
        summaryText,
        debtorId,
        creditorId,
        netAmountEur: Math.abs(netBalanceEur),
        netAmountClp: Math.abs(netBalanceClp)
      });
    }
  }

  return pairBalances;
}

export function calculatePerspectiveSummary(
  perspectiveEntityId: PeerEntityId,
  transactions: PeerTransaction[],
  exchangeRateEurToClp: number
): EntityPerspectiveSummary {
  const activeTx = transactions.filter((t) => !t.isSettled);
  const targetEntity = PEER_ENTITIES.find((e) => e.id === perspectiveEntityId) || {
    id: perspectiveEntityId,
    name: perspectiveEntityId
  };

  let totalOwedToMeEur = 0;
  let totalOwedToMeClp = 0;
  let totalIOweEur = 0;
  let totalIOweClp = 0;

  const otherEntities = PEER_ENTITIES.filter((e) => e.id !== perspectiveEntityId);
  const balancesWithOthers = [];

  for (const other of otherEntities) {
    const iOwe = sumDirectedDebt(activeTx, perspectiveEntityId, other.id, exchangeRateEurToClp);
    const theyOwe = sumDirectedDebt(activeTx, other.id, perspectiveEntityId, exchangeRateEurToClp);

    totalIOweEur += iOwe.eur;
    totalIOweClp += iOwe.clp;
    totalOwedToMeEur += theyOwe.eur;
    totalOwedToMeClp += theyOwe.clp;

    if (iOwe.eur > 0 || iOwe.clp > 0 || theyOwe.eur > 0 || theyOwe.clp > 0) {
      const netEur = theyOwe.totalInEur - iOwe.totalInEur;
      const netClp = netEur * exchangeRateEurToClp;

      let settlementProposal = 'Saldado / Sin diferencia';
      if (netEur > 0.01) {
        settlementProposal = `${other.name} debe pagarte ${formatCurrencyAmount(netEur, 'EUR')} (ó ${formatCurrencyAmount(netClp, 'CLP')})`;
      } else if (netEur < -0.01) {
        settlementProposal = `Debes pagarle a ${other.name} ${formatCurrencyAmount(Math.abs(netEur), 'EUR')} (ó ${formatCurrencyAmount(Math.abs(netClp), 'CLP')})`;
      }

      balancesWithOthers.push({
        otherEntityId: other.id,
        otherEntityName: other.name,
        theyOweMeEur: theyOwe.eur,
        theyOweMeClp: theyOwe.clp,
        iOweThemEur: iOwe.eur,
        iOweThemClp: iOwe.clp,
        netEur,
        netClp,
        settlementProposal
      });
    }
  }

  const totalOwedToMeInEur = totalOwedToMeEur + (exchangeRateEurToClp > 0 ? totalOwedToMeClp / exchangeRateEurToClp : 0);
  const totalIOweInEur = totalIOweEur + (exchangeRateEurToClp > 0 ? totalIOweClp / exchangeRateEurToClp : 0);
  const netBalanceEur = totalOwedToMeInEur - totalIOweInEur;
  const netBalanceClp = netBalanceEur * exchangeRateEurToClp;

  return {
    entityId: perspectiveEntityId,
    entityName: targetEntity.name,
    totalOwedToMeEur,
    totalOwedToMeClp,
    totalIOweEur,
    totalIOweClp,
    netBalanceEur,
    netBalanceClp,
    balancesWithOthers
  };
}
