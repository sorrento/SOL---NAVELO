import React, { useState } from 'react';
import { DollarSign, Plus, CheckCircle2, XCircle, Clock, Building, FileText } from 'lucide-react';
import { QuoteOption, Ticket } from '../../../types/ticket';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { ticketService } from '../../../services/ticketService';

interface QuotesApprovalCardProps {
  ticket: Ticket;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'SGD'];

export const QuotesApprovalCard: React.FC<QuotesApprovalCardProps> = ({ ticket }) => {
  const { currentUser, isOwner, isTech } = useAuth();
  const { toast } = useToast();

  const [showAddForm, setShowAddForm] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [leadTime, setLeadTime] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (ticket.category === 'provisions') return null;

  const quotes = ticket.quotes || [];
  const isClosedOrRejected = ticket.status === 'closed' || ticket.status === 'rejected';

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const numericAmount = parseFloat(amount);
    if (!supplier.trim() || isNaN(numericAmount) || numericAmount <= 0) {
      toast.warning('Enter a valid supplier name and positive amount.', 'Invalid Quote');
      return;
    }

    setSubmitting(true);
    try {
      const newQuote: QuoteOption = {
        id: `q_${Date.now()}`,
        supplier: supplier.trim(),
        amount: numericAmount,
        currency,
        leadTime: leadTime.trim() || undefined,
        notes: notes.trim() || undefined,
        submittedBy: currentUser.name,
        submittedAt: new Date().toISOString(),
        status: 'pending'
      };

      await ticketService.addQuoteOption(ticket.id, newQuote, {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role
      });

      setSupplier('');
      setAmount('');
      setLeadTime('');
      setNotes('');
      setShowAddForm(false);
      toast.success('Quote submitted to Owner for approval.', 'Quote Submitted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit quote', 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (quoteId: string) => {
    if (!currentUser || !isOwner) return;
    try {
      await ticketService.approveQuoteOption(ticket.id, quoteId, {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role
      });
      toast.success('Quote approved and routed to Tech Dept for execution.', 'Quote Approved');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to approve quote', 'Error');
    }
  };

  return (
    <div style={{
      border: '1px solid #ddd6fe',
      backgroundColor: '#faf5ff',
      borderRadius: '12px',
      padding: '1rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <DollarSign size={17} color="#7c3aed" />
          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#4c1d95' }}>
            Multi-Currency Quotes & Owner Approval ({quotes.length})
          </h4>
        </div>

        {(isTech || isOwner) && !isClosedOrRejected && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.35rem 0.7rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#7c3aed',
              color: '#ffffff',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Plus size={14} /> {showAddForm ? 'Cancel' : 'Add Quote'}
          </button>
        )}
      </div>

      {/* Add Quote Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddQuote}
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e9d5ff',
            borderRadius: '10px',
            padding: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem'
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
            <input
              type="text"
              placeholder="Supplier / Yard name *"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              required
              style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
            />
            <div style={{ display: 'flex', gap: '0.3rem' }}>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                style={{ padding: '0.45rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem', fontWeight: 700 }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Amount *"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                style={{ flex: 1, padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
              />
            </div>
            <input
              type="text"
              placeholder="Lead time (e.g. 3 days)"
              value={leadTime}
              onChange={(e) => setLeadTime(e.target.value)}
              style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
            />
          </div>
          <input
            type="text"
            placeholder="Quote notes / scope (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#6d28d9',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {submitting ? 'Submitting...' : 'Submit Quote to Owner'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Quotes List */}
      {quotes.length === 0 ? (
        <div style={{ fontSize: '0.8rem', color: '#6b7280', fontStyle: 'italic' }}>
          No quotes submitted yet. Tech Dept can add one or more supplier quotes here.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {quotes.map((q) => {
            const isApproved = q.status === 'approved';
            const isRejected = q.status === 'rejected';
            return (
              <div
                key={q.id}
                style={{
                  backgroundColor: '#ffffff',
                  border: isApproved
                    ? '1.5px solid #16a34a'
                    : isRejected
                    ? '1px solid #fecaca'
                    : '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '0.75rem 0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  opacity: isRejected ? 0.65 : 1
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Building size={13} color="#64748b" /> {q.supplier}
                    </span>
                    <span style={{
                      fontSize: '0.88rem',
                      fontWeight: 800,
                      color: '#6d28d9',
                      backgroundColor: '#f5f3ff',
                      padding: '1px 8px',
                      borderRadius: '6px'
                    }}>
                      {q.currency} {q.amount.toLocaleString()}
                    </span>
                    {q.leadTime && (
                      <span style={{ fontSize: '0.74rem', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Clock size={12} /> {q.leadTime}
                      </span>
                    )}
                    {isApproved && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.72rem', fontWeight: 800, color: '#15803d', backgroundColor: '#dcfce7', padding: '1px 7px', borderRadius: '9999px' }}>
                        <CheckCircle2 size={12} /> Approved
                      </span>
                    )}
                    {isRejected && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.72rem', fontWeight: 700, color: '#991b1b', backgroundColor: '#fee2e2', padding: '1px 7px', borderRadius: '9999px' }}>
                        <XCircle size={12} /> Not Selected
                      </span>
                    )}
                  </div>
                  {q.notes && <div style={{ fontSize: '0.78rem', color: '#475569' }}>{q.notes}</div>}
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span>Submitted by {q.submittedBy} • {new Date(q.submittedAt).toLocaleDateString()}</span>
                    {q.attachmentUrl && (
                      <a href={q.attachmentUrl} target="_blank" rel="noreferrer" style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: '2px', fontWeight: 700 }}>
                        <FileText size={11} /> {q.attachmentName || 'Quote PDF'}
                      </a>
                    )}
                  </div>
                </div>

                {isOwner && q.status === 'pending' && !isClosedOrRejected && (
                  <button
                    type="button"
                    onClick={() => handleApprove(q.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    <CheckCircle2 size={14} /> Approve Quote
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
