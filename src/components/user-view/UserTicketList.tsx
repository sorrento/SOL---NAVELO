import React, { useState, useMemo } from 'react';
import { Ticket, TicketCategory } from '../../types/ticket';
import { getTicketWaitingFor } from '../../utils/ticketFlow';
import { uniqueCompanyNames } from '../../utils/companyUtils';
import { Ship, Inbox, Eye, EyeOff, Layers, Wrench, Package, Utensils } from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { UserTicketCard } from './UserTicketCard';

interface UserTicketListProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

export const UserTicketList: React.FC<UserTicketListProps> = ({ tickets, onSelectTicket }) => {
  const { currentUser, isFleetManager } = useAuth();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [vesselFilter, setVesselFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [onlyMyTurn, setOnlyMyTurn] = useState<boolean>(false);
  const [showClosed, setShowClosed] = useState<boolean>(false);

  const vessels = useMemo(
    () => uniqueCompanyNames(tickets.map((t) => t.vesselName || t.companyName)),
    [tickets]
  );

  const myTurnCount = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.status !== 'closed' &&
          t.status !== 'rejected' &&
          getTicketWaitingFor(t) === currentUser?.role
      ).length,
    [tickets, currentUser?.role]
  );

  const filtered = useMemo(() => {
    return tickets
      .filter((t) => {
        const isClosed = t.status === 'closed' || t.status === 'rejected';
        if (!showClosed && isClosed) return false;
        if (vesselFilter !== 'all') {
          const v = (t.vesselName || t.companyName || '').toLowerCase();
          if (v !== vesselFilter.toLowerCase()) return false;
        }
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (onlyMyTurn) {
          if (isClosed) return false;
          if (getTicketWaitingFor(t) !== currentUser?.role) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aMyTurn = getTicketWaitingFor(a) === currentUser?.role ? 0 : 1;
        const bMyTurn = getTicketWaitingFor(b) === currentUser?.role ? 0 : 1;
        if (aMyTurn !== bMyTurn) return aMyTurn - bMyTurn;
        return (b.lastActivityAt || b.createdAt).localeCompare(a.lastActivityAt || a.createdAt);
      });
  }, [tickets, showClosed, vesselFilter, categoryFilter, onlyMyTurn, currentUser?.role]);

  const handleDelete = async (e: React.MouseEvent, ticketId: string) => {
    e.stopPropagation();
    const ok = await confirm({
      title: 'Archive Request',
      message: `Archive request #${ticketId}?`,
      confirmText: 'Archive',
      cancelText: 'Cancel',
      type: 'warning'
    });
    if (ok) {
      try {
        await ticketService.archiveTicket(ticketId, {
          name: currentUser?.name || 'Fleet Manager',
          email: currentUser?.email || ''
        });
        toast.success(`Request #${ticketId} archived`, 'Archived');
      } catch {
        toast.error('Failed to archive request', 'Error');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setOnlyMyTurn((prev) => !prev)}
            style={{
              padding: '0.35rem 0.7rem',
              borderRadius: '9999px',
              border: onlyMyTurn ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
              backgroundColor: onlyMyTurn ? '#0284c7' : '#ffffff',
              color: onlyMyTurn ? '#ffffff' : '#334155',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            My Turn ({myTurnCount})
          </button>

          {isFleetManager && vessels.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Ship size={14} color="#0284c7" />
              <select
                value={vesselFilter}
                onChange={(e) => setVesselFilter(e.target.value)}
                style={{
                  padding: '0.32rem 0.55rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.78rem',
                  fontWeight: 600
                }}
              >
                <option value="all">All Vessels</option>
                {vessels.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
          )}

          <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
            {[
              { id: 'all', title: 'All Categories', icon: <Layers size={14} /> },
              { id: 'maintenance' as TicketCategory, title: 'Maintenance / Repair', icon: <Wrench size={14} /> },
              { id: 'spare_parts' as TicketCategory, title: 'Spare Parts', icon: <Package size={14} /> },
              { id: 'provisions' as TicketCategory, title: 'Provisions', icon: <Utensils size={14} /> }
            ].map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.title}
                  aria-label={cat.title}
                  onClick={() => setCategoryFilter(cat.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.3rem 0.45rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? '#0f172a' : 'transparent',
                    color: active ? '#ffffff' : '#475569'
                  }}
                >
                  {cat.icon}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowClosed((prev) => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            padding: '0.32rem 0.6rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            backgroundColor: showClosed ? '#0f172a' : '#f8fafc',
            color: showClosed ? '#ffffff' : '#475569',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {showClosed ? <EyeOff size={13} /> : <Eye size={13} />}
          {showClosed ? 'Hide Closed' : 'Show Closed'}
        </button>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div style={{
          padding: '2.5rem 1rem',
          textAlign: 'center',
          color: '#64748b',
          backgroundColor: '#f8fafc',
          borderRadius: '10px',
          border: '1px dashed #cbd5e1'
        }}>
          <Inbox size={28} color="#94a3b8" style={{ marginBottom: '0.5rem' }} />
          <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>No matching requests</div>
          <div style={{ fontSize: '0.78rem' }}>Adjust your filters or submit a new vessel request.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {filtered.map((t) => (
            <UserTicketCard
              key={t.id}
              ticket={t}
              onSelect={onSelectTicket}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};
