import React, { useState, useEffect } from 'react';
import {
  PeerTransaction,
  PeerEntity,
  PEER_ENTITIES,
  PeerCurrency,
  ExchangeRateInfo
} from '../../types/peerBalance';
import { peerBalanceService } from '../../services/peerBalanceService';
import { useToast } from '../../context/ToastContext';
import { X, Save, ArrowRightLeft, DollarSign, Calendar, FileText, Tag, RefreshCw, AlertCircle } from 'lucide-react';

interface PeerTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactionToEdit?: PeerTransaction | null;
  currentExchangeRate: ExchangeRateInfo;
  currentUserEmail: string;
  currentUserName?: string;
  onSaved?: () => void;
}

export const PeerTransactionModal: React.FC<PeerTransactionModalProps> = ({
  isOpen,
  onClose,
  transactionToEdit,
  currentExchangeRate,
  currentUserEmail,
  currentUserName,
  onSaved
}) => {
  const { toast } = useToast();
  const [debtorId, setDebtorId] = useState<string>('julio');
  const [creditorId, setCreditorId] = useState<string>('milenko');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<PeerCurrency>('CLP');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState<string>('');
  const [category, setCategory] = useState<PeerTransaction['category']>('operacional');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (transactionToEdit) {
      setDebtorId(transactionToEdit.debtorId);
      setCreditorId(transactionToEdit.creditorId);
      setAmount(transactionToEdit.amount.toString());
      setCurrency(transactionToEdit.currency);
      setDate(transactionToEdit.date);
      setReason(transactionToEdit.reason);
      setCategory(transactionToEdit.category || 'operacional');
      setNotes(transactionToEdit.notes || '');
    } else {
      // Default setup
      setDebtorId('julio');
      setCreditorId('milenko');
      setAmount('');
      setCurrency('CLP');
      setDate(new Date().toISOString().split('T')[0]);
      setReason('');
      setCategory('operacional');
      setNotes('');
    }
  }, [transactionToEdit, isOpen]);

  if (!isOpen) return null;

  const numAmount = parseFloat(amount) || 0;
  const convertedEquivalent =
    currency === 'EUR'
      ? numAmount * currentExchangeRate.rateEurToClp
      : currentExchangeRate.rateEurToClp > 0
      ? numAmount / currentExchangeRate.rateEurToClp
      : 0;

  const handleSwap = () => {
    const temp = debtorId;
    setDebtorId(creditorId);
    setCreditorId(temp);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtorId || !creditorId) {
      toast.error('Debes seleccionar quién debe y a quién', 'Validación');
      return;
    }
    if (debtorId === creditorId) {
      toast.error('El deudor y el acreedor no pueden ser la misma entidad', 'Validación');
      return;
    }
    if (numAmount <= 0) {
      toast.error('Ingresa un monto válido mayor a 0', 'Validación');
      return;
    }
    if (!reason.trim()) {
      toast.error('Ingresa el motivo o descripción del gasto/deuda', 'Validación');
      return;
    }

    try {
      setIsSubmitting(true);
      if (transactionToEdit) {
        await peerBalanceService.updateTransaction(
          transactionToEdit.id,
          {
            debtorId,
            creditorId,
            amount: numAmount,
            currency,
            date,
            reason: reason.trim(),
            category,
            notes: notes.trim()
          },
          currentUserEmail,
          currentUserName
        );
        toast.success('Transacción actualizada y auditada correctamente', 'Actualizado');
      } else {
        await peerBalanceService.createTransaction(
          {
            debtorId,
            creditorId,
            amount: numAmount,
            currency,
            date,
            reason: reason.trim(),
            category,
            notes: notes.trim(),
            exchangeRateAtDate: currentExchangeRate.rateEurToClp
          },
          currentUserEmail,
          currentUserName
        );
        toast.success('Nueva deuda registrada en el balance', 'Registrado');
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err: any) {
      console.error('Error saving transaction:', err);
      toast.error(err.message || 'Error al guardar el registro', 'Error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          padding: 0
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            color: '#ffffff',
            borderTopLeftRadius: '16px',
            borderTopRightRadius: '16px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'rgba(56, 189, 248, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8'
              }}
            >
              <DollarSign size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                {transactionToEdit ? 'Editar Deuda / Movimiento' : 'Registrar Nueva Deuda'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
                Auditoría en tiempo real para brain, boss y bladerunner
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '0.25rem',
              borderRadius: '6px',
              display: 'flex'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          {/* Pair Selector: Debtor -> Creditor */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: '0.75rem',
              alignItems: 'center',
              backgroundColor: '#f8fafc',
              padding: '1rem',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              marginBottom: '1.25rem'
            }}
          >
            {/* Debtor */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#ef4444', marginBottom: '0.35rem' }}>
                🔴 ¿QUIÉN DEBE? (Deudor)
              </label>
              <select
                value={debtorId}
                onChange={(e) => setDebtorId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff'
                }}
              >
                {PEER_ENTITIES.map((ent) => (
                  <option key={ent.id} value={ent.id} disabled={ent.id === creditorId}>
                    {ent.avatarIcon} {ent.name} ({ent.country})
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '1.2rem' }}>
              <button
                type="button"
                onClick={handleSwap}
                title="Invertir dirección"
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                }}
              >
                <ArrowRightLeft size={15} />
              </button>
            </div>

            {/* Creditor */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#10b981', marginBottom: '0.35rem' }}>
                🟢 ¿A QUIÉN LE DEBE? (Acreedor)
              </label>
              <select
                value={creditorId}
                onChange={(e) => setCreditorId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff'
                }}
              >
                {PEER_ENTITIES.map((ent) => (
                  <option key={ent.id} value={ent.id} disabled={ent.id === debtorId}>
                    {ent.avatarIcon} {ent.name} ({ent.country})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount & Currency */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.4rem' }}>
                Monto <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    outline: 'none'
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.4rem' }}>
                Divisa
              </label>
              <div style={{ display: 'flex', borderRadius: '8px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                <button
                  type="button"
                  onClick={() => setCurrency('CLP')}
                  style={{
                    flex: 1,
                    padding: '0.65rem 0.5rem',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: currency === 'CLP' ? '#0284c7' : '#f8fafc',
                    color: currency === 'CLP' ? '#ffffff' : '#64748b'
                  }}
                >
                  🇨🇱 CLP ($)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('EUR')}
                  style={{
                    flex: 1,
                    padding: '0.65rem 0.5rem',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: currency === 'EUR' ? '#0284c7' : '#f8fafc',
                    color: currency === 'EUR' ? '#ffffff' : '#64748b'
                  }}
                >
                  🇪🇺 EUR (€)
                </button>
              </div>
            </div>
          </div>

          {/* Conversion Live Preview Callout */}
          {numAmount > 0 && (
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '0.65rem 0.9rem',
                fontSize: '0.8rem',
                color: '#1e40af',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1.25rem'
              }}
            >
              <span>
                Equivalente al tipo de cambio actual (1€ = ${currentExchangeRate.rateEurToClp.toLocaleString('es-CL')} CLP):
              </span>
              <strong style={{ fontSize: '0.95rem' }}>
                {currency === 'EUR'
                  ? `$${Math.round(convertedEquivalent).toLocaleString('es-CL')} CLP`
                  : `€${convertedEquivalent.toFixed(2)} EUR`}
              </strong>
            </div>
          )}

          {/* Date & Category */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.4rem' }}>
                <Calendar size={14} /> Fecha del Gasto / Deuda
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border)'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.4rem' }}>
                <Tag size={14} /> Categoría / Tipo
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  backgroundColor: '#ffffff'
                }}
              >
                <option value="operacional">🏢 Gasto Operacional</option>
                <option value="servicios">💻 Servicios / Software</option>
                <option value="reembolso">🔄 Reembolso Directo</option>
                <option value="adelanto">⚡ Adelanto de Fondos</option>
                <option value="prestamo">🤝 Préstamo Entre Pares</option>
                <option value="otro">📦 Otro Concepto</option>
              </select>
            </div>
          </div>

          {/* Reason */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.4rem' }}>
              <FileText size={14} /> Motivo / Concepto <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Pago servidor Hetzner, Licencias OpenAI, Pasaje reunión, Factura ArtBPO..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                fontSize: '0.9rem',
                borderRadius: '8px',
                border: '1px solid var(--border)'
              }}
            />
          </div>

          {/* Notes */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
              Notas Adicionales (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Detalles de facturas, enlaces de transferencias, acuerdos..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                fontSize: '0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Footer Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                padding: '0.6rem 1.25rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#64748b',
                backgroundColor: '#f1f5f9',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '0.6rem 1.5rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                color: '#ffffff',
                backgroundColor: '#0284c7',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)'
              }}
            >
              {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
              {transactionToEdit ? 'Guardar Cambios' : 'Registrar Deuda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
