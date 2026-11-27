import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  PeerTransaction,
  PeerEntity,
  PEER_ENTITIES,
  ExchangeRateInfo,
  isUserAuthorizedForPeerBalance,
  PeerEntityId
} from '../../types/peerBalance';
import { peerBalanceService, formatCurrencyAmount } from '../../services/peerBalanceService';
import { PeerTransactionModal } from './PeerTransactionModal';
import { AuditLogDrawer } from './AuditLogDrawer';
import { PerspectiveView } from './PerspectiveView';
import { NettingMatrixView } from './NettingMatrixView';
import { TransactionListView } from './TransactionListView';
import {
  DollarSign,
  Plus,
  RefreshCw,
  Scale,
  Eye,
  List,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  ArrowRightLeft,
  Sparkles
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export const PeerBalanceMainView: React.FC = () => {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [transactions, setTransactions] = useState<PeerTransaction[]>([]);
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateInfo>({
    rateEurToClp: 1035.0,
    date: new Date().toISOString().split('T')[0],
    source: 'Cargando tipo de cambio...',
    lastUpdated: new Date().toISOString()
  });
  const [loading, setLoading] = useState(true);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [isRefreshingRate, setIsRefreshingRate] = useState(false);

  // Sub-tabs: perspective | matrix | list
  const [activeTab, setActiveTab] = useState<'perspective' | 'matrix' | 'list'>('perspective');

  // Selected perspective (Default to current user if matches Milenko, Julio, or Ivan)
  const defaultPerspective: PeerEntityId =
    currentUser?.email === 'boss@npr.cl'
      ? 'julio'
      : currentUser?.email === 'bladerunner@npr.cl'
      ? 'ivan'
      : 'milenko';

  const [selectedPerspective, setSelectedPerspective] = useState<PeerEntityId>(defaultPerspective);

  // Modals & Drawers state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txToEdit, setTxToEdit] = useState<PeerTransaction | null>(null);
  const [auditDrawerTx, setAuditDrawerTx] = useState<PeerTransaction | null>(null);

  // Manual rate edit modal / popover
  const [isEditingRate, setIsEditingRate] = useState(false);
  const [manualRateInput, setManualRateInput] = useState<string>('');

  const isAuthorized = isUserAuthorizedForPeerBalance(currentUser?.email);

  // Load exchange rate & subscribe to transactions
  useEffect(() => {
    if (!isAuthorized) return;

    // 1. Fetch Exchange Rate
    peerBalanceService
      .getExchangeRate()
      .then((rate) => {
        setExchangeRate(rate);
        setManualRateInput(rate.rateEurToClp.toString());
      })
      .catch((err) => {
        console.error('Error al obtener tipo de cambio:', err);
        toast.error('No se pudo obtener el tipo de cambio', 'Error');
      });

    // 2. Subscribe to transactions
    const unsub = peerBalanceService.subscribeTransactions(
      (list) => {
        setTransactions(list);
        setSubscriptionError(null);
        setLoading(false);
      },
      (err) => {
        setSubscriptionError(err.message || 'Error al sincronizar transacciones con Firestore');
        setLoading(false);
        toast.error('No se pudieron sincronizar las transacciones desde la nube', 'Error de Firestore');
      }
    );

    return () => unsub();
  }, [isAuthorized]);

  const handleRefreshRate = async () => {
    try {
      setIsRefreshingRate(true);
      const rate = await peerBalanceService.getExchangeRate();
      setExchangeRate(rate);
      setManualRateInput(rate.rateEurToClp.toString());
      if (rate.isFallback) {
        toast.warning(
          rate.warning || 'Se está usando una tasa estimada de referencia (1 EUR = $1.035 CLP).',
          'Tasa Estimada'
        );
      } else {
        toast.success(
          `Tasa actualizada: 1 EUR = $${rate.rateEurToClp.toLocaleString('es-CL')} CLP (${rate.source})`,
          'Tipo de Cambio'
        );
      }
    } catch (e) {
      toast.error('No se pudo actualizar el tipo de cambio en línea', 'Error');
    } finally {
      setIsRefreshingRate(false);
    }
  };

  const handleSaveManualRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(manualRateInput);
    if (!num || num <= 0) {
      toast.error('Ingresa una tasa de cambio válida', 'Error');
      return;
    }
    const updatedRate: ExchangeRateInfo = {
      rateEurToClp: num,
      date: new Date().toISOString().split('T')[0],
      source: `Tasa manual fijada por ${currentUser?.name || currentUser?.email}`,
      lastUpdated: new Date().toISOString(),
      isCustom: true
    };
    setExchangeRate(updatedRate);
    await peerBalanceService.cacheExchangeRate(updatedRate);
    setIsEditingRate(false);
    toast.success(`Tipo de cambio fijado a 1 EUR = $${num.toLocaleString('es-CL')} CLP`, 'Guardado');
  };

  if (!isAuthorized) {
    return (
      <div
        className="card"
        style={{
          padding: '3rem 2rem',
          textAlign: 'center',
          backgroundColor: '#ffffff',
          maxWidth: '650px',
          margin: '2rem auto'
        }}
      >
        <ShieldCheck size={48} color="#ef4444" style={{ marginBottom: '1rem' }} />
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
          Módulo de Acceso Restringido
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.5 }}>
          Esta sección de <strong>Balance Entre Pares y Neteo Financiero</strong> está reservada exclusivamente
          para la administración de NPR (<code>brain@npr.cl</code>, <code>boss@npr.cl</code>, <code>bladerunner@npr.cl</code>).
        </p>
      </div>
    );
  }

  // Precomputations
  const nettingPairs = peerBalanceService.calculateNettingMatrix(transactions, exchangeRate.rateEurToClp);
  const perspectiveSummary = peerBalanceService.calculatePerspectiveSummary(
    selectedPerspective,
    transactions,
    exchangeRate.rateEurToClp
  );

  const activeCount = transactions.filter((t) => !t.isSettled).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', paddingBottom: '3rem' }}>
      {/* Top Banner & Action Controls */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '1.5rem',
          border: '1px solid var(--border)',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#e0f2fe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0284c7'
              }}
            >
              <Scale size={18} />
            </div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              Balance & Neteo Entre Pares
            </h1>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                padding: '0.15rem 0.5rem',
                borderRadius: '9999px',
                border: '1px solid #bfdbfe'
              }}
            >
              🔒 Brain • Boss • Bladerunner
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
            Registro auditable de deudas, gastos cruzados y compensación neta entre socios y empresas (EUR / CLP).
          </p>
        </div>

        {/* Action Buttons & Currency Widget */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Rate Widget */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '0.45rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem'
            }}
          >
            <div>
              <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                Tipo de Cambio Hoy
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
                1 € = ${exchangeRate.rateEurToClp.toLocaleString('es-CL')} CLP
              </div>
            </div>
            <button
              type="button"
              onClick={handleRefreshRate}
              disabled={isRefreshingRate}
              title="Actualizar tipo de cambio del día"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.3rem',
                cursor: 'pointer',
                display: 'flex',
                color: '#475569'
              }}
            >
              <RefreshCw size={13} className={isRefreshingRate ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => setIsEditingRate(!isEditingRate)}
              title="Ajustar tasa manualmente"
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                fontSize: '0.75rem',
                color: '#0284c7',
                fontWeight: 700,
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              {isEditingRate ? 'Cerrar' : 'Ajustar'}
            </button>
          </div>

          {/* New Transaction Button */}
          <button
            type="button"
            onClick={() => {
              setTxToEdit(null);
              setIsTxModalOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.6rem 1.15rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)'
            }}
          >
            <Plus size={16} /> Registrar Deuda / Movimiento
          </button>
        </div>
      </div>

      {/* Warning Banners (Fallback Rate / Firestore Error) */}
      {exchangeRate.isFallback && (
        <div
          role="alert"
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #f59e0b',
            borderRadius: '10px',
            padding: '0.75rem 1.1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            color: '#92400e',
            fontSize: '0.85rem',
            fontWeight: 600
          }}
        >
          <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} />
          <span>
            {exchangeRate.warning ||
              `Tasa estimada de referencia en uso (1 EUR = $${exchangeRate.rateEurToClp.toLocaleString('es-CL')} CLP). Verifica la conexión o ajusta la tasa manualmente.`}
          </span>
        </div>
      )}

      {subscriptionError && (
        <div
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #f87171',
            borderRadius: '10px',
            padding: '0.75rem 1.1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            color: '#991b1b',
            fontSize: '0.85rem',
            fontWeight: 600
          }}
        >
          <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
          <span>Error de sincronización con Firestore: {subscriptionError}</span>
        </div>
      )}

      {/* Manual Rate Edit Inline Form */}
      {isEditingRate && (
        <form
          onSubmit={handleSaveManualRate}
          style={{
            backgroundColor: '#eff6ff',
            border: '1px solid #93c5fd',
            borderRadius: '10px',
            padding: '0.75rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            animation: 'fadeIn 0.2s ease-in'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e40af' }}>
              Fijar valor 1 EUR en CLP:
            </span>
            <input
              type="number"
              step="any"
              value={manualRateInput}
              onChange={(e) => setManualRateInput(e.target.value)}
              style={{
                width: '120px',
                padding: '0.35rem 0.5rem',
                borderRadius: '6px',
                border: '1px solid #60a5fa',
                fontWeight: 700
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setIsEditingRate(false)}
              style={{
                padding: '0.35rem 0.75rem',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              style={{
                padding: '0.35rem 0.85rem',
                backgroundColor: '#1d4ed8',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Aplicar Tasa
            </button>
          </div>
        </form>
      )}

      {/* Navigation Sub-tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={() => setActiveTab('perspective')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.75rem 1.25rem',
            fontSize: '0.9rem',
            fontWeight: 800,
            border: 'none',
            borderBottom: activeTab === 'perspective' ? '3px solid #0284c7' : '3px solid transparent',
            backgroundColor: 'transparent',
            color: activeTab === 'perspective' ? '#0284c7' : '#64748b',
            cursor: 'pointer'
          }}
        >
          <Eye size={16} /> Punto de Vista Individual
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.75rem 1.25rem',
            fontSize: '0.9rem',
            fontWeight: 800,
            border: 'none',
            borderBottom: activeTab === 'matrix' ? '3px solid #0284c7' : '3px solid transparent',
            backgroundColor: 'transparent',
            color: activeTab === 'matrix' ? '#0284c7' : '#64748b',
            cursor: 'pointer'
          }}
        >
          <ArrowRightLeft size={16} /> Neteo & Compensación ({nettingPairs.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('list')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.75rem 1.25rem',
            fontSize: '0.9rem',
            fontWeight: 800,
            border: 'none',
            borderBottom: activeTab === 'list' ? '3px solid #0284c7' : '3px solid transparent',
            backgroundColor: 'transparent',
            color: activeTab === 'list' ? '#0284c7' : '#64748b',
            cursor: 'pointer'
          }}
        >
          <List size={16} /> Registro Histórico y Auditoría ({transactions.length})
        </button>
      </div>

      {/* Main Tab Contents */}
      {activeTab === 'perspective' && (
        <PerspectiveView
          summary={perspectiveSummary}
          selectedEntityId={selectedPerspective}
          onSelectEntity={(id) => setSelectedPerspective(id)}
          exchangeRate={exchangeRate}
        />
      )}

      {activeTab === 'matrix' && (
        <NettingMatrixView nettingPairs={nettingPairs} exchangeRate={exchangeRate} />
      )}

      {activeTab === 'list' && (
        <TransactionListView
          transactions={transactions}
          exchangeRate={exchangeRate}
          currentUserEmail={currentUser.email}
          currentUserName={currentUser.name}
          onEditTransaction={(tx) => {
            setTxToEdit(tx);
            setIsTxModalOpen(true);
          }}
          onViewAudit={(tx) => setAuditDrawerTx(tx)}
        />
      )}

      {/* Modals & Drawers */}
      <PeerTransactionModal
        isOpen={isTxModalOpen}
        onClose={() => {
          setIsTxModalOpen(false);
          setTxToEdit(null);
        }}
        transactionToEdit={txToEdit}
        currentExchangeRate={exchangeRate}
        currentUserEmail={currentUser.email}
        currentUserName={currentUser.name}
      />

      <AuditLogDrawer
        isOpen={!!auditDrawerTx}
        onClose={() => setAuditDrawerTx(null)}
        logs={auditDrawerTx?.auditTrail || []}
        transactionTitle={auditDrawerTx ? `${auditDrawerTx.reason} (${formatCurrencyAmount(auditDrawerTx.amount, auditDrawerTx.currency)})` : ''}
      />
    </div>
  );
};
