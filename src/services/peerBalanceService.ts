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
  PeerEntityId
} from '../types/peerBalance';
import {
  calculateNettingMatrix,
  calculatePerspectiveSummary,
  formatCurrencyAmount
} from '../utils/peerBalanceCalculations';

export { formatCurrencyAmount };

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
    } catch (e) {
      console.warn('Error leyendo cache local de tipo de cambio:', e);
    }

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

    // 5. Fallback por defecto (observable)
    const warning =
      'No se pudo obtener el tipo de cambio en línea. Se usa una tasa estimada de referencia (1 EUR = $1.035 CLP).';
    console.warn(`[peerBalanceService] ${warning}`);
    const fallbackRate: ExchangeRateInfo = {
      rateEurToClp: DEFAULT_FALLBACK_EUR_CLP,
      date: todayStr,
      source: 'Tasa Estimada de Referencia (1 EUR = $1.035 CLP)',
      lastUpdated: new Date().toISOString(),
      isFallback: true,
      warning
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
  subscribeTransactions(
    callback: (txs: PeerTransaction[]) => void,
    onError?: (error: Error) => void
  ) {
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
          console.error('Error en suscripción de Firestore (peer_transactions):', err);
          onError?.(err);
        }
      );
    } catch (e: any) {
      console.error('Error inicializando suscripción de Firestore (peer_transactions):', e);
      onError?.(e instanceof Error ? e : new Error(String(e)));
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

    // 1. Persistir en Firestore primero; si falla, propagar error sin simular éxito
    const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
    await setDoc(docRef, newTx);

    // 2. Actualizar cache local y notificar a la UI tras confirmar persistencia
    const local = getLocalTransactions();
    const updatedLocal = [newTx, ...local.filter((t) => t.id !== id)];
    saveLocalTransactions(updatedLocal);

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

    // 1. Persistir en Firestore primero; si falla, propagar error
    const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
    await setDoc(docRef, mergedTx, { merge: true });

    // 2. Actualizar y notificar localmente tras confirmar persistencia
    const nextLocal = local.map(t => (t.id === id ? mergedTx : t));
    saveLocalTransactions(nextLocal);
  },

  /**
   * Eliminar transacción
   */
  async deleteTransaction(id: string): Promise<void> {
    const docRef = doc(db, TRANSACTIONS_COLLECTION, id);
    await deleteDoc(docRef);

    const local = getLocalTransactions();
    saveLocalTransactions(local.filter(t => t.id !== id));
  },

  /**
   * CÁLCULO DE NETEO BILATERAL
   */
  calculateNettingMatrix,

  /**
   * CÁLCULO DE PERSPECTIVA INDIVIDUAL
   */
  calculatePerspectiveSummary
};
