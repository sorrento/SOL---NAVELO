import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  PeerTransaction,
  PeerEntity,
  PeerAuditLog,
  ExchangeRateInfo,
  PEER_ENTITIES,
  NettingPairBalance,
  EntityPerspectiveSummary,
  PeerEntityId
} from '../types/peerBalance';

const TRANSACTIONS_COLLECTION = 'peer_transactions';
const SETTINGS_COLLECTION = 'peer_settings';
const EXCHANGE_RATE_DOC = 'exchange_rate';
const LOCAL_STORAGE_TX_KEY = 'ticketator_peer_transactions';
const LOCAL_STORAGE_RATE_KEY = 'ticketator_peer_exchange_rate';

// Event listener local para sincronizar vistas inmediatamente
const listeners = new Set<(txs: PeerTransaction[]) => void>();

function notifyListeners(txs: PeerTransaction[]) {
  listeners.forEach((fn) => {
    try {
      fn(txs);
    } catch (e) {
      console.warn('Error in listener callback:', e);
    }
  });
}

// Fallback tasa si la API falla o no hay conexión (1 EUR ≈ 1.035 CLP)
const DEFAULT_FALLBACK_EUR_CLP = 1035.0;

function getLocalTransactions(): PeerTransaction[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_TX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalTransactions(txs: PeerTransaction[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_TX_KEY, JSON.stringify(txs));
    notifyListeners(txs);
  } catch (e) {
    console.warn('Could not save to localStorage:', e);
  }
}

export const peerBalanceService = {
  /**
   * Obtener transacciones directamente
   */
  getTransactions(): PeerTransaction[] {
    return getLocalTransactions();
  },

  /**
   * Obtener tasa de cambio del día (EUR -> CLP)
   */
  async getExchangeRate(): Promise<ExchangeRateInfo> {
    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Revisar cache local
    try {
      const local = localStorage.getItem(LOCAL_STORAGE_RATE_KEY);
      if (local) {
        const parsed = JSON.parse(local) as ExchangeRateInfo;
        if (parsed.isCustom || parsed.date === todayStr) {
          return parsed;
        }
      }
    } catch {}

    // 2. Intentar recuperar desde Firestore
    try {
      const docRef = doc(db, SETTINGS_COLLECTION, EXCHANGE_RATE_DOC);
      const snapshot = await getDoc(docRef);
      if (snapshot.exists()) {
        const saved = snapshot.data() as ExchangeRateInfo;
        if (saved.isCustom || saved.date === todayStr) {
          localStorage.setItem(LOCAL_STORAGE_RATE_KEY, JSON.stringify(saved));
          return saved;
        }
      }
    } catch (e) {
      console.warn('Could not read cached exchange rate from Firebase:', e);
    }

    // 3. Intentar consultar API de tipo de cambio en tiempo real (open.er-api.com)
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/EUR');
      if (res.ok) {
        const data = await res.json();
        if (data && data.rates && data.rates.CLP) {
          const rateInfo: ExchangeRateInfo = {
            rateEurToClp: Number(data.rates.CLP.toFixed(2)),
            date: todayStr,
            source: 'open.er-api.com (EUR/CLP Oficial)',
            lastUpdated: new Date().toISOString()
          };
          this.cacheExchangeRate(rateInfo).catch(() => {});
          localStorage.setItem(LOCAL_STORAGE_RATE_KEY, JSON.stringify(rateInfo));
          return rateInfo;
        }
      }
    } catch (err) {
      console.warn('Error fetching EUR/CLP rate from open.er-api:', err);
    }

    // 4. Fallback mindicador.cl
    try {
      const resM = await fetch('https://mindicador.cl/api/euro');
      if (resM.ok) {
        const dataM = await resM.json();
        if (dataM && dataM.serie && dataM.serie[0] && dataM.serie[0].valor) {
          const rateInfo: ExchangeRateInfo = {
            rateEurToClp: Number(dataM.serie[0].valor.toFixed(2)),
            date: todayStr,
            source: 'mindicador.cl (Euro Observado)',
            lastUpdated: new Date().toISOString()
          };
          this.cacheExchangeRate(rateInfo).catch(() => {});
          localStorage.setItem(LOCAL_STORAGE_RATE_KEY, JSON.stringify(rateInfo));
          return rateInfo;
        }
      }
    } catch (err2) {
      console.warn('Error fetching EUR rate from mindicador:', err2);
    }

    // 5. Fallback por defecto
    const fallbackRate: ExchangeRateInfo = {
      rateEurToClp: DEFAULT_FALLBACK_EUR_CLP,
      date: todayStr,
      source: 'Tasa Estimada de Referencia (1 EUR = $1.035 CLP)',
      lastUpdated: new Date().toISOString()
    };
    return fallbackRate;
  },

  /**
   * Guardar o sobreescribir tasa manual
   */
  async cacheExchangeRate(rateInfo: ExchangeRateInfo): Promise<void> {
    localStorage.setItem(LOCAL_STORAGE_RATE_KEY, JSON.stringify(rateInfo));
    try {
      const docRef = doc(db, SETTINGS_COLLECTION, EXCHANGE_RATE_DOC);
      await setDoc(docRef, rateInfo, { merge: true });
    } catch (e) {
      console.warn('Failed to cache exchange rate to Firestore:', e);
    }
  },

  /**
   * Suscribirse en tiempo real a todas las transacciones entre pares
   */
  subscribeTransactions(callback: (txs: PeerTransaction[]) => void) {
    listeners.add(callback);

    // 1. Emitir inmediatamente el estado local
    const local = getLocalTransactions();
    callback(local);

    // 2. Suscribir a Firestore
    let unsubFirestore: (() => void) | null = null;
    try {
      const q = query(collection(db, TRANSACTIONS_COLLECTION), orderBy('date', 'desc'));
      unsubFirestore = onSnapshot(
        q,
        (snapshot) => {
          if (!snapshot.empty) {
            const list: PeerTransaction[] = snapshot.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PeerTransaction, 'id'>)
            }));
            saveLocalTransactions(list);
          } else {
            // Si Firestore está vacío pero tenemos transacciones locales, mantenerlas
            const current = getLocalTransactions();
            if (current.length === 0) {
              callback([]);
            }
          }
        },
        (err) => {
          console.warn('Firestore subscription permission error, using local data:', err);
        }
      );
    } catch (e) {
      console.warn('Error initializing firestore subscription:', e);
    }

    return () => {
      listeners.delete(callback);
      if (unsubFirestore) {
        unsubFirestore();
      }
    };
  },

  /**
   * Crear nueva transacción con log de auditoría
   */
  async createTransaction(
    params: {
      debtorId: PeerEntityId;
      creditorId: PeerEntityId;
      amount: number;
      currency: 'EUR' | 'CLP';
      date: string;
      reason: string;
      category?: PeerTransaction['category'];
      notes?: string;
      exchangeRateAtDate?: number;
    },
    userEmail: string,
    userName?: string
  ): Promise<string> {
    const now = new Date().toISOString();
    const id = `tx_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    const debtor = PEER_ENTITIES.find((e) => e.id === params.debtorId);
    const creditor = PEER_ENTITIES.find((e) => e.id === params.creditorId);

    const initialAudit: PeerAuditLog = {
      id: `audit_${Date.now()}_1`,
      action: 'create',
      performedBy: userEmail,
      performedByName: userName || userEmail,
      timestamp: now,
      details: `Registro inicial de deuda: ${debtor?.name || params.debtorId} debe a ${creditor?.name || params.creditorId} ${params.amount} ${params.currency}. Concepto: "${params.reason}"`
    };

    const newTx: PeerTransaction = {
      id,
      debtorId: params.debtorId,
      debtorName: debtor?.name || params.debtorId,
      creditorId: params.creditorId,
      creditorName: creditor?.name || params.creditorId,
      amount: Number(params.amount),
      currency: params.currency,
      exchangeRateAtDate: params.exchangeRateAtDate,
      date: params.date,
      reason: params.reason.trim(),
      category: params.category || 'operacional',
      notes: params.notes?.trim() || '',
      isSettled: false,
      createdAt: now,
      createdBy: userEmail,
      createdByName: userName,
      updatedAt: now,
      updatedBy: userEmail,
      updatedByName: userName,
      auditTrail: [initialAudit]
    };

    // 1. Guardar y notificar inmediatamente a la UI
    const local = getLocalTransactions();
    const updatedLocal = [newTx, ...local.filter((t) => t.id !== id)];
    saveLocalTransactions(updatedLocal);

    // 2. Persistir en Firestore
    try {
      const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
      await setDoc(docRef, newTx);
    } catch (e: any) {
      console.warn('Guardado en local. Error en Firebase:', e);
    }

    return id;
  },

  /**
   * Actualizar transacción con registro de auditoría de cambios
   */
  async updateTransaction(
    id: string,
    updatedFields: Partial<PeerTransaction>,
    userEmail: string,
    userName?: string
  ): Promise<void> {
    const local = getLocalTransactions();
    const currentData = local.find(t => t.id === id);

    const now = new Date().toISOString();

    const changedFields: string[] = [];
    if (currentData) {
      if (updatedFields.amount !== undefined && updatedFields.amount !== currentData.amount) {
        changedFields.push(`Monto: ${currentData.amount} -> ${updatedFields.amount}`);
      }
      if (updatedFields.currency !== undefined && updatedFields.currency !== currentData.currency) {
        changedFields.push(`Divisa: ${currentData.currency} -> ${updatedFields.currency}`);
      }
      if (updatedFields.debtorId !== undefined && updatedFields.debtorId !== currentData.debtorId) {
        const dName = PEER_ENTITIES.find(e => e.id === updatedFields.debtorId)?.name || updatedFields.debtorId;
        changedFields.push(`Deudor: ${currentData.debtorName} -> ${dName}`);
      }
      if (updatedFields.creditorId !== undefined && updatedFields.creditorId !== currentData.creditorId) {
        const cName = PEER_ENTITIES.find(e => e.id === updatedFields.creditorId)?.name || updatedFields.creditorId;
        changedFields.push(`Acreedor: ${currentData.creditorName} -> ${cName}`);
      }
      if (updatedFields.reason !== undefined && updatedFields.reason !== currentData.reason) {
        changedFields.push(`Motivo modificado`);
      }
      if (updatedFields.date !== undefined && updatedFields.date !== currentData.date) {
        changedFields.push(`Fecha: ${currentData.date} -> ${updatedFields.date}`);
      }
      if (updatedFields.isSettled !== undefined && updatedFields.isSettled !== currentData.isSettled) {
        changedFields.push(`Estado: ${updatedFields.isSettled ? 'Marcado como SALDADO' : 'Reabierto como PENDIENTE'}`);
      }
    }

    const auditLog: PeerAuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      action: updatedFields.isSettled !== undefined && updatedFields.isSettled !== currentData?.isSettled ? 'settle' : 'update',
      performedBy: userEmail,
      performedByName: userName || userEmail,
      timestamp: now,
      details: changedFields.length > 0 ? changedFields.join(', ') : 'Edición general de detalles',
      previousData: currentData ? {
        amount: currentData.amount,
        currency: currentData.currency,
        debtorId: currentData.debtorId,
        creditorId: currentData.creditorId,
        reason: currentData.reason,
        date: currentData.date,
        isSettled: currentData.isSettled
      } : {},
      newData: updatedFields
    };

    const debtor = updatedFields.debtorId ? PEER_ENTITIES.find(e => e.id === updatedFields.debtorId) : null;
    const creditor = updatedFields.creditorId ? PEER_ENTITIES.find(e => e.id === updatedFields.creditorId) : null;

    const mergedTx: PeerTransaction = {
      ...(currentData || ({} as PeerTransaction)),
      ...updatedFields,
      id,
      ...(debtor ? { debtorName: debtor.name } : {}),
      ...(creditor ? { creditorName: creditor.name } : {}),
      updatedAt: now,
      updatedBy: userEmail,
      updatedByName: userName,
      auditTrail: [auditLog, ...(currentData?.auditTrail || [])]
    };

    // Actualizar y notificar localmente
    const nextLocal = local.map(t => (t.id === id ? mergedTx : t));
    saveLocalTransactions(nextLocal);

    // Intentar actualizar Firestore
    try {
      const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
      await setDoc(docRef, mergedTx, { merge: true });
    } catch (e) {
      console.warn('Actualizado en local. Error Firestore:', e);
    }
  },

  /**
   * Eliminar transacción
   */
  async deleteTransaction(id: string): Promise<void> {
    const local = getLocalTransactions();
    saveLocalTransactions(local.filter(t => t.id !== id));

    try {
      const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
      await deleteDoc(docRef);
    } catch (e) {
      console.warn('Eliminado en local. Error Firestore:', e);
    }
  },

  /**
   * CÁLCULO DE NETEO BILATERAL
   */
  calculateNettingMatrix(transactions: PeerTransaction[], exchangeRateEurToClp: number): NettingPairBalance[] {
    const activeTx = transactions.filter((t) => !t.isSettled);
    const entities = PEER_ENTITIES;
    const pairBalances: NettingPairBalance[] = [];

    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const entA = entities[i];
        const entB = entities[j];

        const aOwesB_tx = activeTx.filter(t => t.debtorId === entA.id && t.creditorId === entB.id);
        const aOwesB_EUR = aOwesB_tx.filter(t => t.currency === 'EUR').reduce((acc, t) => acc + t.amount, 0);
        const aOwesB_CLP = aOwesB_tx.filter(t => t.currency === 'CLP').reduce((acc, t) => acc + t.amount, 0);

        const bOwesA_tx = activeTx.filter(t => t.debtorId === entB.id && t.creditorId === entA.id);
        const bOwesA_EUR = bOwesA_tx.filter(t => t.currency === 'EUR').reduce((acc, t) => acc + t.amount, 0);
        const bOwesA_CLP = bOwesA_tx.filter(t => t.currency === 'CLP').reduce((acc, t) => acc + t.amount, 0);

        if (aOwesB_EUR === 0 && aOwesB_CLP === 0 && bOwesA_EUR === 0 && bOwesA_CLP === 0) {
          continue;
        }

        const aOwesB_TotalInEur = aOwesB_EUR + (exchangeRateEurToClp > 0 ? aOwesB_CLP / exchangeRateEurToClp : 0);
        const bOwesA_TotalInEur = bOwesA_EUR + (exchangeRateEurToClp > 0 ? bOwesA_CLP / exchangeRateEurToClp : 0);

        const netBalanceEur = bOwesA_TotalInEur - aOwesB_TotalInEur;
        const netBalanceClp = netBalanceEur * exchangeRateEurToClp;

        let debtorId: PeerEntityId | null = null;
        let creditorId: PeerEntityId | null = null;
        let summaryText = 'Cuentas saldadas (Saldo neto $0)';
        const absEur = Math.abs(netBalanceEur);
        const absClp = Math.abs(netBalanceClp);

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
          aOwesB_EUR,
          aOwesB_CLP,
          bOwesA_EUR,
          bOwesA_CLP,
          netBalanceEur,
          netBalanceClp,
          summaryText,
          debtorId,
          creditorId,
          netAmountEur: absEur,
          netAmountClp: absClp
        });
      }
    }

    return pairBalances;
  },

  /**
   * CÁLCULO DE PERSPECTIVA INDIVIDUAL
   */
  calculatePerspectiveSummary(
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
      const iOwe_tx = activeTx.filter(t => t.debtorId === perspectiveEntityId && t.creditorId === other.id);
      const iOweEur = iOwe_tx.filter(t => t.currency === 'EUR').reduce((acc, t) => acc + t.amount, 0);
      const iOweClp = iOwe_tx.filter(t => t.currency === 'CLP').reduce((acc, t) => acc + t.amount, 0);

      const theyOwe_tx = activeTx.filter(t => t.debtorId === other.id && t.creditorId === perspectiveEntityId);
      const theyOweEur = theyOwe_tx.filter(t => t.currency === 'EUR').reduce((acc, t) => acc + t.amount, 0);
      const theyOweClp = theyOwe_tx.filter(t => t.currency === 'CLP').reduce((acc, t) => acc + t.amount, 0);

      totalIOweEur += iOweEur;
      totalIOweClp += iOweClp;
      totalOwedToMeEur += theyOweEur;
      totalOwedToMeClp += theyOweClp;

      if (iOweEur > 0 || iOweClp > 0 || theyOweEur > 0 || theyOweClp > 0) {
        const iOweNormalizedEur = iOweEur + (exchangeRateEurToClp > 0 ? iOweClp / exchangeRateEurToClp : 0);
        const theyOweNormalizedEur = theyOweEur + (exchangeRateEurToClp > 0 ? theyOweClp / exchangeRateEurToClp : 0);
        const netEur = theyOweNormalizedEur - iOweNormalizedEur;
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
          theyOweMeEur: theyOweEur,
          theyOweMeClp: theyOweClp,
          iOweThemEur: iOweEur,
          iOweThemClp: iOweClp,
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
};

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
