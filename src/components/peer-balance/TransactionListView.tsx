import React, { useState } from 'react';
import {
  PeerTransaction,
  ExchangeRateInfo,
  PEER_ENTITIES
} from '../../types/peerBalance';
import { formatCurrencyAmount, peerBalanceService } from '../../services/peerBalanceService';
import {
  Calendar,
  DollarSign,
  Edit2,
  Trash2,
  History,
  CheckCircle,
  AlertCircle,
  Clock,
  Filter,
  ArrowRight,
  ShieldCheck,
  Search
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface TransactionListViewProps {
  transactions: PeerTransaction[];
  exchangeRate: ExchangeRateInfo;
  currentUserEmail: string;
  currentUserName?: string;
  onEditTransaction: (tx: PeerTransaction) => void;
  onViewAudit: (tx: PeerTransaction) => void;
}

export const TransactionListView: React.FC<TransactionListViewProps> = ({
  transactions,
  exchangeRate,
  currentUserEmail,
  currentUserName,
  onEditTransaction,
  onViewAudit
}) => {
  const { toast } = useToast();
  const [filterEntity, setFilterEntity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'settled'>('pending');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredTransactions = transactions.filter((tx) => {
    // Status filter
    if (filterStatus === 'pending' && tx.isSettled) return false;
    if (filterStatus === 'settled' && !tx.isSettled) return false;

    // Entity filter (if either debtor or creditor)
    if (filterEntity !== 'all') {
      if (tx.debtorId !== filterEntity && tx.creditorId !== filterEntity) return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchReason = tx.reason.toLowerCase().includes(q);
      const matchDebtor = tx.debtorName.toLowerCase().includes(q);
      const matchCreditor = tx.creditorName.toLowerCase().includes(q);
      const matchNotes = (tx.notes || '').toLowerCase().includes(q);
      if (!matchReason && !matchDebtor && !matchCreditor && !matchNotes) return false;
    }

    return true;
  });

  const handleToggleSettle = async (tx: PeerTransaction) => {
    const nextSettled = !tx.isSettled;
    try {
      await peerBalanceService.updateTransaction(
        tx.id,
        {
          isSettled: nextSettled,
          settledAt: nextSettled ? new Date().toISOString() : undefined,
          settledBy: nextSettled ? currentUserEmail : undefined
        },
        currentUserEmail,
        currentUserName
      );
      toast.success(
        nextSettled ? 'Registro marcado como SALDADO' : 'Registro reabierto como PENDIENTE',
        'Estado Actualizado'
      );
    } catch (err: any) {
      toast.error('Error al cambiar estado de la deuda', 'Error');
    }
  };

  const handleDelete = async (tx: PeerTransaction) => {
    if (!window.confirm(`¿Seguro que deseas eliminar el registro "${tx.reason}" de ${tx.amount} ${tx.currency}? Esta acción es irreversible.`)) {
      return;
    }
    try {
      await peerBalanceService.deleteTransaction(tx.id);
      toast.success('Transacción eliminada correctamente', 'Eliminado');
    } catch (err: any) {
      toast.error('Error al eliminar registro', 'Error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Filters Bar */}
      <div
        className="card"
        style={{
          padding: '1rem 1.25rem',
          backgroundColor: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          {/* Search Box */}
          <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 240px' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
            <input
              type="text"
              placeholder="Buscar por motivo, persona, notas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                fontSize: '0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                outline: 'none'
              }}
            />
          </div>

          {/* Entity Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={15} color="#64748b" />
            <select
              value={filterEntity}
              onChange={(e) => setFilterEntity(e.target.value)}
              style={{
                padding: '0.5rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                borderRadius: '8px',
                border: '1px solid var(--border)',
                backgroundColor: '#ffffff'
              }}
            >
              <option value="all">Todas las entidades</option>
              {PEER_ENTITIES.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.avatarIcon} {ent.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Tabs */}
          <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setFilterStatus('pending')}
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                backgroundColor: filterStatus === 'pending' ? '#ffffff' : 'transparent',
                color: filterStatus === 'pending' ? '#0284c7' : '#64748b',
                boxShadow: filterStatus === 'pending' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              Pendientes ({transactions.filter((t) => !t.isSettled).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('settled')}
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                backgroundColor: filterStatus === 'settled' ? '#ffffff' : 'transparent',
                color: filterStatus === 'settled' ? '#10b981' : '#64748b',
                boxShadow: filterStatus === 'settled' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              Saldados ({transactions.filter((t) => t.isSettled).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              style={{
                padding: '0.35rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                backgroundColor: filterStatus === 'all' ? '#ffffff' : 'transparent',
                color: filterStatus === 'all' ? '#334155' : '#64748b',
                boxShadow: filterStatus === 'all' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              Todos ({transactions.length})
            </button>
          </div>
        </div>
      </div>

      {/* Transactions Table / List */}
      <div className="card" style={{ padding: 0, overflow: 'hidden', backgroundColor: '#ffffff' }}>
        {filteredTransactions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#94a3b8' }}>
            <DollarSign size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <h4 style={{ margin: 0, fontSize: '1rem', color: '#334155', fontWeight: 700 }}>
              No se encontraron registros
            </h4>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem' }}>
              Intenta cambiar los filtros o registra un nuevo movimiento arriba.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  <th style={{ padding: '0.85rem 1rem' }}>Fecha</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Deudor (Debe)</th>
                  <th style={{ padding: '0.85rem 0.5rem', textAlign: 'center' }}></th>
                  <th style={{ padding: '0.85rem 1rem' }}>Acreedor (Recibe)</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Concepto / Motivo</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Monto Original</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Equivalente</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Estado</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Acciones & Auditoría</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((tx) => {
                  const debtor = PEER_ENTITIES.find((e) => e.id === tx.debtorId);
                  const creditor = PEER_ENTITIES.find((e) => e.id === tx.creditorId);

                  const eqAmount =
                    tx.currency === 'EUR'
                      ? tx.amount * exchangeRate.rateEurToClp
                      : exchangeRate.rateEurToClp > 0
                      ? tx.amount / exchangeRate.rateEurToClp
                      : 0;

                  const eqCurrency = tx.currency === 'EUR' ? 'CLP' : 'EUR';

                  return (
                    <tr
                      key={tx.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        backgroundColor: tx.isSettled ? '#fcfdfd' : '#ffffff',
                        opacity: tx.isSettled ? 0.75 : 1,
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      {/* Date */}
                      <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', color: '#64748b', fontWeight: 600 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Calendar size={13} /> {tx.date}
                        </div>
                      </td>

                      {/* Debtor */}
                      <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>{debtor?.avatarIcon || '🔴'}</span>
                          <span style={{ fontWeight: 700, color: '#dc2626' }}>{tx.debtorName}</span>
                        </div>
                      </td>

                      {/* Arrow */}
                      <td style={{ padding: '0.85rem 0.5rem', textAlign: 'center', color: '#94a3b8' }}>
                        <ArrowRight size={14} />
                      </td>

                      {/* Creditor */}
                      <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>{creditor?.avatarIcon || '🟢'}</span>
                          <span style={{ fontWeight: 700, color: '#16a34a' }}>{tx.creditorName}</span>
                        </div>
                      </td>

                      {/* Reason */}
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{tx.reason}</div>
                        {tx.notes && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>
                            {tx.notes}
                          </div>
                        )}
                      </td>

                      {/* Original Amount */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                          {formatCurrencyAmount(tx.amount, tx.currency)}
                        </div>
                      </td>

                      {/* Equivalent Amount */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#64748b' }}>
                          ≈ {formatCurrencyAmount(eqAmount, eqCurrency)}
                        </div>
                      </td>

                      {/* Status */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleSettle(tx)}
                          title="Click para cambiar estado"
                          style={{
                            border: 'none',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '9999px',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            backgroundColor: tx.isSettled ? '#dcfce7' : '#fee2e2',
                            color: tx.isSettled ? '#15803d' : '#b91c1c'
                          }}
                        >
                          {tx.isSettled ? (
                            <>
                              <CheckCircle size={12} /> Saldado
                            </>
                          ) : (
                            <>
                              <Clock size={12} /> Pendiente
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions & Audit */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          {/* Audit Trail Button */}
                          <button
                            type="button"
                            onClick={() => onViewAudit(tx)}
                            title={`Ver historial de auditoría (${tx.auditTrail?.length || 1} registros)`}
                            style={{
                              backgroundColor: '#f1f5f9',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '0.35rem 0.5rem',
                              color: '#475569',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              fontSize: '0.75rem',
                              fontWeight: 700
                            }}
                          >
                            <History size={13} /> {tx.auditTrail?.length || 1}
                          </button>

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            title="Editar transacción"
                            style={{
                              backgroundColor: '#f1f5f9',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '0.35rem',
                              color: '#0284c7',
                              cursor: 'pointer'
                            }}
                          >
                            <Edit2 size={13} />
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            title="Eliminar registro"
                            style={{
                              backgroundColor: '#fee2e2',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '0.35rem',
                              color: '#dc2626',
                              cursor: 'pointer'
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
